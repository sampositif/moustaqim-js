# moustaqim

**Prayer times, qibla direction and Hijri date for 14,788 cities, computed 100% offline.**
Zero dependencies, no API key, no network request.

This is the calculation engine behind [Moustaqim](https://moustaqim.com/heure-priere/) and the [Moustaqim browser extension](https://moustaqim.com/heure-priere/), verified minute by minute against the website.

```bash
npm install moustaqim
```

## Usage

```js
const { getPrayerTimes, nextPrayer, getQibla, toHijri, searchCities } = require('moustaqim');

// By city slug (14,788 cities with coordinates and IANA timezone included)
getPrayerTimes('paris', { method: 'UOIF', date: new Date('2026-12-05') });
// {
//   date: '2026-12-05', timezone: 'Europe/Paris',
//   times: { fajr: '07:07', sunrise: '08:27', dhuhr: '12:41', asr: '14:37', sunset: '16:55', maghrib: '16:58', isha: '18:15' },
//   city: { name: 'Paris', country: 'France', url: 'https://moustaqim.com/heure-priere/france/paris.html' },
//   ...
// }

// By coordinates
getPrayerTimes({ lat: 33.5731, lng: -7.5898, timezone: 'Africa/Casablanca' }, { method: 'MWL', asr: 'standard' });

nextPrayer('istanbul');          // { prayer: 'dhuhr', time: '12:56', minutesLeft: 56 }
getQibla('paris');               // { bearing: 119.2, cardinal: 'ESE' }
toHijri(new Date(2026, 11, 5), { lang: 'en' }); // { year: 1448, month: 6, day: 23, monthName: 'Jumada al-Thaniyah' }
searchCities('casa', 3);         // [{ name: 'Casablanca', country: 'Maroc', lat, lng, timezone, url }, ...]
```

TypeScript types are included.

## API

| Function | Returns |
|---|---|
| `getPrayerTimes(location, { date, method, asr })` | Times for Fajr, sunrise, Dhuhr, Asr, sunset, Maghrib, Isha (`HH:MM`, local time of the city) |
| `nextPrayer(location, opts)` | Next prayer and minutes left |
| `getQibla(location)` | Bearing from true north + cardinal point |
| `toHijri(date, { adjust, lang })` | Tabular Hijri date, `adjust` -2..+2 days for local moon sighting, month names in `fr`, `en`, `ar` |
| `searchCities(query, limit)` | Accent-insensitive city search, sorted by population |
| `getCity(slug, countrySlug?)` / `nearestCity(lat, lng)` | City lookup |

`location` is a city slug (`'paris'`), a city object, or `{ lat, lng, timezone }` (or `utcOffset` in hours).

### Calculation methods

| `method` | Fajr / Isha | Used in |
|---|---|---|
| `UOIF` | 12.55° / 12.55° | France (Musulmans de France) |
| `ISNA` (default) | 15° / 15° | North America |
| `MWL` | 18° / 17° | Europe, Far East |
| `MAKKAH` | 18.5° / 90 min | Arabian Peninsula (Umm al-Qura) |
| `EGYPT` | 19.5° / 17.5° | Africa, Middle East |
| `KARACHI` | 18° / 18° | Pakistan, India, Bangladesh |
| `TEHRAN` | 17.7° / 14° | Iran |

`asr`: `'standard'` (Shafi'i, Maliki, Hanbali) or `'hanafi'`.

## Full timetables

Each city object has a `url` to its page on Moustaqim, with the monthly timetable, the Ramadan calendar (imsak and iftar) and the times in 32 languages: [moustaqim.com/heure-priere](https://moustaqim.com/heure-priere/).

## License

MIT. Calculation engine written by Moustaqim from public astronomical formulas (US Naval Observatory solar coordinates, Meeus julian day).

Made by [Moustaqim](https://moustaqim.com/), a free multilingual Islamic website: Quran in 32 languages, prayer times, Hijri calendar, hadith and more.
