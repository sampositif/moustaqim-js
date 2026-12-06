/*!
 * Moteur de calcul Moustaqim : horaires de prière, qibla.
 * (c) Moustaqim, https://moustaqim.com/ : licence MIT.
 *
 * Écrit à partir des formules astronomiques publiques :
 *  - jour julien (algorithme classique de Meeus) ;
 *  - coordonnées solaires approchées de l'US Naval Observatory (déclinaison, équation du temps) ;
 *  - angle horaire du soleil pour une hauteur donnée ;
 *  - hauteur de l'Asr par la longueur de l'ombre (1 fois ou 2 fois la hauteur de l'objet).
 */
'use strict';

const RAD = Math.PI / 180;
const sin = (d) => Math.sin(d * RAD);
const cos = (d) => Math.cos(d * RAD);
const tan = (d) => Math.tan(d * RAD);
const asinD = (x) => Math.asin(x) / RAD;
const acosD = (x) => Math.acos(x) / RAD;
const atanD = (x) => Math.atan(x) / RAD;
const atan2D = (y, x) => Math.atan2(y, x) / RAD;
const wrap = (x, m) => ((x % m) + m) % m;

/**
 * Paramètres des méthodes de calcul (valeurs publiées par chaque organisme).
 * fajr / isha : angle sous l'horizon en degrés ; ishaMinutes : délai fixe après le maghrib ;
 * maghribAngle : angle (Téhéran) au lieu du coucher + délai.
 */
const METHODS = {
  UOIF:    { id: 0, fajr: 12.55, isha: 12.55 },
  ISNA:    { id: 1, fajr: 15,    isha: 15 },
  MWL:     { id: 2, fajr: 18,    isha: 17 },
  MAKKAH:  { id: 3, fajr: 18.5,  ishaMinutes: 90 },
  EGYPT:   { id: 4, fajr: 19.5,  isha: 17.5 },
  KARACHI: { id: 5, fajr: 18,    isha: 18 },
  TEHRAN:  { id: 6, fajr: 17.7,  isha: 14, maghribAngle: 4.5 },
};
const METHOD_BY_ID = Object.values(METHODS).reduce((acc, m) => { acc[m.id] = m; return acc; }, {});
const MAGHRIB_DELAY_MIN = 3;      // marge de prudence après le coucher du soleil
const HORIZON = 0.833;            // réfraction + demi-diamètre du disque solaire

/** Jour julien à 0 h TU pour une date grégorienne. */
function julianDay(year, month, day) {
  let y = year, m = month;
  if (m <= 2) { y -= 1; m += 12; }
  const century = Math.floor(y / 100);
  const gregorian = 2 - century + Math.floor(century / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + gregorian - 1524.5;
}

/** Déclinaison du soleil (degrés) et équation du temps (heures) pour un jour julien. */
function solar(jd) {
  const n = jd - 2451545.0;                                  // jours depuis J2000.0
  const meanAnomaly = wrap(357.529 + 0.98560028 * n, 360);
  const meanLongitude = wrap(280.459 + 0.98564736 * n, 360);
  const eclipticLongitude = wrap(meanLongitude + 1.915 * sin(meanAnomaly) + 0.020 * sin(2 * meanAnomaly), 360);
  const obliquity = 23.439 - 0.00000036 * n;
  const declination = asinD(sin(obliquity) * sin(eclipticLongitude));
  const rightAscension = wrap(atan2D(cos(obliquity) * sin(eclipticLongitude), cos(eclipticLongitude)) / 15, 24);
  return { declination, equationOfTime: meanLongitude / 15 - rightAscension };
}

/** Calcule les horaires d'une journée, en heures décimales locales. */
function computeDay(opts) {
  const { year, month, day, lat, lng, utcOffset } = opts;
  const method = typeof opts.method === 'number' ? METHOD_BY_ID[opts.method] : METHODS[opts.method || 'ISNA'];
  if (!method) throw new Error('moustaqim: méthode de calcul inconnue');
  const shadow = opts.asr === 'hanafi' || opts.asr === 1 ? 2 : 1;
  const base = julianDay(year, month, day) - lng / 360;      // jour julien ramené au méridien du lieu

  // Midi solaire et angle horaire, évalués à l'instant approché de chaque prière.
  const noonAt = (approx) => wrap(12 - solar(base + approx / 24).equationOfTime, 24);
  const hourAngle = (altitude, approx) => {
    const decl = solar(base + approx / 24).declination;
    return acosD((sin(altitude) - sin(decl) * sin(lat)) / (cos(decl) * cos(lat))) / 15;
  };
  const beforeNoon = (depression, approx) => noonAt(approx) - hourAngle(-depression, approx);
  const afterNoon = (depression, approx) => noonAt(approx) + hourAngle(-depression, approx);
  const asrAt = (approx) => {
    const decl = solar(base + approx / 24).declination;
    const altitude = atanD(1 / (shadow + tan(Math.abs(lat - decl))));
    return noonAt(approx) + hourAngle(altitude, approx);
  };

  // Valeurs de départ (heures) puis une passe de calcul, en temps solaire du lieu.
  const t = {
    fajr: beforeNoon(method.fajr, 5),
    sunrise: beforeNoon(HORIZON, 6),
    dhuhr: noonAt(12),
    asr: asrAt(13),
    sunset: afterNoon(HORIZON, 18),
    maghrib: method.maghribAngle ? afterNoon(method.maghribAngle, 18) : NaN,
    isha: method.isha !== undefined ? afterNoon(method.isha, 18) : NaN,
  };

  // Passage à l'heure légale du lieu.
  const shift = utcOffset - lng / 15;
  for (const k of Object.keys(t)) t[k] += shift;
  t.dhuhr += (opts.dhuhrMinutes || 0) / 60;
  if (!method.maghribAngle) t.maghrib = t.sunset + MAGHRIB_DELAY_MIN / 60;
  if (method.ishaMinutes) t.isha = t.maghrib + method.ishaMinutes / 60;

  // Hautes latitudes : chaque horaire lié à un angle reste dans une part de la nuit
  // proportionnelle à cet angle (angle / 60 de la durée coucher -> lever).
  const night = wrap(t.sunrise - t.sunset, 24);
  const cap = (angle) => (angle / 60) * night;
  const fajrMax = cap(method.fajr);
  if (Number.isNaN(t.fajr) || wrap(t.sunrise - t.fajr, 24) > fajrMax) t.fajr = t.sunrise - fajrMax;
  const ishaMax = cap(method.isha !== undefined ? method.isha : 18);
  if (Number.isNaN(t.isha) || wrap(t.isha - t.sunset, 24) > ishaMax) t.isha = t.sunset + ishaMax;
  const maghribMax = cap(method.maghribAngle || 4);
  if (Number.isNaN(t.maghrib) || wrap(t.maghrib - t.sunset, 24) > maghribMax) t.maghrib = t.sunset + maghribMax;

  return t;
}

/** Heures décimales -> "HH:MM", arrondi à la minute la plus proche. */
function formatTime(hours) {
  if (Number.isNaN(hours)) return null;
  const totalMinutes = Math.floor(wrap(hours, 24) * 60 + 0.5);
  const h = Math.floor(totalMinutes / 60) % 24, m = totalMinutes % 60;
  return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
}

/** Décalage UTC (heures) d'un fuseau IANA à midi local du jour donné. */
function tzOffsetHours(tz, year, month, day) {
  const noonUtc = Date.UTC(year, month - 1, day, 12, 0, 0);
  const parts = {};
  for (const p of new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(new Date(noonUtc))) parts[p.type] = p.value;
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour % 24, +parts.minute, +parts.second);
  return (asUtc - noonUtc) / 3600000;
}

/** Date du jour { y, m, d } dans un fuseau IANA. */
function localDateInTz(tz, now = new Date()) {
  const parts = {};
  for (const p of new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(now)) parts[p.type] = p.value;
  return { y: +parts.year, m: +parts.month, d: +parts.day };
}

/** Heure courante (heures décimales) dans un fuseau IANA. */
function nowHoursInTz(tz, now = new Date()) {
  const parts = {};
  for (const p of new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit' })
    .formatToParts(now)) parts[p.type] = p.value;
  return +parts.hour + +parts.minute / 60 + +parts.second / 3600;
}

/** Direction de la Kaaba (degrés depuis le nord géographique, sens horaire). */
function qiblaBearing(lat, lng) {
  const kaabaLat = 21.4225, kaabaLng = 39.8262;
  const y = sin(kaabaLng - lng);
  const x = cos(lat) * tan(kaabaLat) - sin(lat) * cos(kaabaLng - lng);
  return wrap(atan2D(y, x), 360);
}

module.exports = { METHODS, computeDay, formatTime, tzOffsetHours, localDateInTz, nowHoursInTz, qiblaBearing, julianDay, solar };
