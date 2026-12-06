'use strict';
const assert = require('assert');
const mq = require('..');
// parité site (README extension, 07/10/2026 Paris ISNA)
const r = mq.getPrayerTimes('paris', { date: new Date('2026-10-07T10:00:00Z'), method: 'ISNA' });
assert.deepStrictEqual([r.times.fajr, r.times.sunrise, r.times.dhuhr, r.times.asr, r.times.maghrib, r.times.isha],
  ['06:32', '07:59', '13:38', '16:41', '19:20', '20:44'], JSON.stringify(r.times));
assert.strictEqual(r.source, 'https://moustaqim.com/heure-priere/france/paris.html');
assert.strictEqual(mq.getQibla('paris').bearing, 119.2);
assert.strictEqual(mq.getQibla({ lat: 36.7538, lng: 3.0588 }).bearing > 100, true);
assert.strictEqual(mq.searchCities('casa')[0].name.startsWith('Casa'), true);
assert.strictEqual(mq.nearestCity(48.86, 2.35).slug, 'paris');
assert.strictEqual(mq.citiesCount(), 14788);
const h = mq.toHijri(new Date(2026, 11, 5), { lang: 'en' });
assert.ok(h.year === 1448, JSON.stringify(h));
const n = mq.nextPrayer('paris');
assert.ok(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].includes(n.prayer) && n.minutesLeft >= 0);
assert.throws(() => mq.getPrayerTimes('xxyyzzqq'));
console.log('OK', r.times, mq.toHijri(new Date(2026, 11, 5)), n);
