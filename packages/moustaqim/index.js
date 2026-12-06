/*!
 * moustaqim : horaires de prière, qibla et calendrier hégirien, 100 % hors ligne.
 * https://moustaqim.com/heure-priere/
 *
 * Moteur de calcul Moustaqim (parité vérifiée à la minute près avec moustaqim.com).
 * (c) Moustaqim : licence MIT.
 */
'use strict';

const E = require('./src/engine.js');
const H = require('./src/hijri.js');

const SITE = 'https://moustaqim.com';

const METHODS = Object.fromEntries(Object.entries(E.METHODS).map(([k, v]) => [k, v.id]));
const ASR = { STANDARD: 0, SHAFII: 0, HANAFI: 1 };
const PRAYERS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'sunset', 'maghrib', 'isha'];
const CARDINALS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];

const HIJRI_MONTHS = {
  fr: H.HIJRI_MONTHS_FR,
  en: ['Muharram', 'Safar', 'Rabi al-Awwal', 'Rabi al-Thani', 'Jumada al-Ula', 'Jumada al-Thaniyah',
    'Rajab', 'Shaban', 'Ramadan', 'Shawwal', 'Dhu al-Qadah', 'Dhu al-Hijjah'],
  ar: ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة',
    'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'],
};

// ---------------------------------------------------------------- villes

let _db = null;
function db() {
  if (!_db) {
    const raw = require('./data/cities.json');
    _db = { tz: raw.timezones, rows: raw.cities };
  }
  return _db;
}

function rowToCity(r) {
  const d = db();
  return {
    slug: r[0], countrySlug: r[1], name: r[2], country: r[3], countryCode: r[4],
    lat: r[5], lng: r[6], population: r[7], timezone: d.tz[r[8]],
    url: `${SITE}/heure-priere/${r[1]}/${r[0]}.html`,
  };
}

const norm = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Recherche une ville par nom (insensible aux accents). Résultats triés par population. */
function searchCities(query, limit = 10) {
  const n = norm(query);
  if (n.length < 2) return [];
  const starts = [], contains = [];
  for (const r of db().rows) {
    const nc = norm(r[2]);
    if (nc.startsWith(n) || r[0].startsWith(n)) starts.push(r);
    else if (contains.length < limit && (nc.includes(n) || norm(r[3]).startsWith(n))) contains.push(r);
    if (starts.length >= limit) break;
  }
  return starts.concat(contains).slice(0, limit).map(rowToCity);
}

/** Ville exacte par slug, ex. getCity('paris') ou getCity('paris', 'france'). */
function getCity(slug, countrySlug) {
  const s = norm(slug).replace(/\s+/g, '-');
  for (const r of db().rows) {
    if (r[0] === s && (!countrySlug || r[1] === countrySlug)) return rowToCity(r);
  }
  return null;
}

/** Ville la plus proche de coordonnées GPS. */
function nearestCity(lat, lng) {
  let best = null, bd = Infinity;
  const k = Math.cos(lat * Math.PI / 180);
  for (const r of db().rows) {
    const dx = r[5] - lat, dy = (r[6] - lng) * k;
    const d = dx * dx + dy * dy;
    if (d < bd) { bd = d; best = r; }
  }
  return best ? rowToCity(best) : null;
}

function citiesCount() { return db().rows.length; }

// ---------------------------------------------------------------- calculs

function resolveLocation(loc) {
  if (typeof loc === 'string') {
    const c = getCity(loc) || searchCities(loc, 1)[0];
    if (!c) throw new Error(`moustaqim: ville introuvable "${loc}"`);
    return c;
  }
  if (!loc || typeof loc.lat !== 'number' || typeof loc.lng !== 'number') {
    throw new Error('moustaqim: location = slug de ville ou { lat, lng, timezone }');
  }
  return loc;
}

function ymdInTz(date, tz) {
  if (!tz) return { y: date.getFullYear(), m: date.getMonth() + 1, d: date.getDate() };
  return E.localDateInTz(tz, date);
}

function methodId(m) {
  if (m === undefined || m === null) return METHODS.ISNA;
  if (typeof m === 'number') return m;
  const id = METHODS[String(m).toUpperCase()];
  if (id === undefined) throw new Error(`moustaqim: méthode inconnue "${m}" (${Object.keys(METHODS).join(', ')})`);
  return id;
}

function asrId(a) {
  if (a === undefined || a === null) return 0;
  if (typeof a === 'number') return a;
  return ASR[String(a).toUpperCase()] ?? 0;
}

/**
 * Horaires de prière d'un jour.
 * @param {string|{lat:number,lng:number,timezone?:string,utcOffset?:number}} location
 * @param {{date?:Date, method?:string|number, asr?:'standard'|'hanafi'}} [opts]
 */
function getPrayerTimes(location, opts = {}) {
  const loc = resolveLocation(location);
  const date = opts.date instanceof Date ? opts.date : new Date();
  const tz = loc.timezone;
  const { y, m, d } = ymdInTz(date, tz);
  const offset = typeof loc.utcOffset === 'number'
    ? loc.utcOffset
    : tz ? E.tzOffsetHours(tz, y, m, d) : -date.getTimezoneOffset() / 60;

  const h = E.computeDay({ year: y, month: m, day: d, lat: loc.lat, lng: loc.lng, utcOffset: offset,
    method: methodId(opts.method), asr: asrId(opts.asr) });
  const times = {};
  PRAYERS.forEach((p) => { times[p] = E.formatTime(h[p]); });
  return {
    date: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
    timezone: tz || null,
    utcOffset: offset,
    times,
    hours: Object.fromEntries(PRAYERS.map((p) => [p, h[p]])),
    city: loc.slug ? { name: loc.name, country: loc.country, url: loc.url } : null,
    source: loc.url || `${SITE}/heure-priere/`,
  };
}

/** Prochaine prière (hors lever/coucher du soleil) et temps restant en minutes. */
function nextPrayer(location, opts = {}) {
  const loc = resolveLocation(location);
  const now = opts.date instanceof Date ? opts.date : new Date();
  const today = getPrayerTimes(loc, { ...opts, date: now });
  const nowH = loc.timezone ? E.nowHoursInTz(loc.timezone, now) : now.getHours() + now.getMinutes() / 60;
  for (const p of ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']) {
    if (today.hours[p] > nowH) {
      return { prayer: p, time: today.times[p], minutesLeft: Math.round((today.hours[p] - nowH) * 60) };
    }
  }
  const tomorrow = getPrayerTimes(loc, { ...opts, date: new Date(now.getTime() + 86400000) });
  return { prayer: 'fajr', time: tomorrow.times.fajr, minutesLeft: Math.round((24 - nowH + tomorrow.hours.fajr) * 60), tomorrow: true };
}

/** Direction de la qibla (degrés depuis le nord, sens horaire) + point cardinal. */
function getQibla(location) {
  const loc = resolveLocation(location);
  const bearing = Math.round(E.qiblaBearing(loc.lat, loc.lng) * 10) / 10;
  return { bearing, cardinal: CARDINALS[Math.round(bearing / 22.5) % 16] };
}

/**
 * Date hégirienne (calendrier tabulaire). adjust : correctif -2..+2 jours selon l'observation locale.
 * @param {Date} [date] @param {{adjust?:number, lang?:'fr'|'en'|'ar'}} [opts]
 */
function toHijri(date = new Date(), opts = {}) {
  const h = H.toHijri(date.getFullYear(), date.getMonth() + 1, date.getDate(), opts.adjust || 0);
  if (!h) return null;
  const names = HIJRI_MONTHS[opts.lang] || HIJRI_MONTHS.fr;
  return { year: h.y, month: h.m, day: h.d, monthName: names[h.m - 1] };
}

module.exports = {
  getPrayerTimes, nextPrayer, getQibla, toHijri,
  searchCities, getCity, nearestCity, citiesCount,
  METHODS, ASR, PRAYERS, HIJRI_MONTHS,
  computeDay: E.computeDay, formatTime: E.formatTime,
};
