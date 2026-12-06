/* Conversion gregorien -> hégirien (calendrier tabulaire, algorithme koweitien classique).
 * Le calendrier tabulaire peut décaler de ±1 jour par rapport à l'observation :
 * un correctif (adjustDays, -2..+2) est proposé dans l'UI.
 */

'use strict';

const HIJRI_MONTHS_FR = [
  'Mouharram', 'Safar', 'Rabi al-awwal', 'Rabi ath-thani',
  'Joumada al-oula', 'Joumada ath-thania', 'Rajab', 'Chaabane',
  'Ramadan', 'Chawwal', 'Dhou al-qida', 'Dhou al-hijja',
];

function gregorianToJD(year, month, day) {
  if (month <= 2) { year -= 1; month += 12; }
  const A = Math.floor(year / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (year + 4716)) + Math.floor(30.6001 * (month + 1)) + day + B - 1524.5;
}

function jdToHijri(jd) {
  let l = Math.floor(jd) - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j = Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) +
    Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
  l = l - Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
    Math.floor(j / 16) * Math.floor((15238 * j) / 43) + 29;
  const m = Math.floor((24 * l) / 709);
  const d = l - Math.floor((709 * m) / 24);
  const y = 30 * n + j - 30;
  return { y, m, d };
}

// adjustDays : correctif manuel (-2..+2) si l'observation locale diffère.
function toHijri(year, month, day, adjustDays = 0) {
  const jd = gregorianToJD(year, month, day) + adjustDays;
  const h = jdToHijri(jd);
  if (h.m < 1 || h.m > 12 || h.d < 1 || h.d > 30) return null;
  return { y: h.y, m: h.m, d: h.d, monthName: HIJRI_MONTHS_FR[h.m - 1] };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { toHijri, gregorianToJD, jdToHijri, HIJRI_MONTHS_FR };
}
if (typeof window !== 'undefined') window.HijriLib = { toHijri, HIJRI_MONTHS_FR };
