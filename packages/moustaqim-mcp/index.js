#!/usr/bin/env node
/**
 * Moustaqim MCP server : horaires de prière, qibla et date hégirienne.
 * 14 788 villes, calcul 100 % local (aucun appel réseau). https://moustaqim.com/heure-priere/
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const mq = require('moustaqim');
const { version } = require('./package.json');

const SOURCE = 'Source: Moustaqim (https://moustaqim.com/heure-priere/)';
const methodEnum = z.enum(['UOIF', 'ISNA', 'MWL', 'MAKKAH', 'EGYPT', 'KARACHI', 'TEHRAN']);

const locationShape = {
  city: z.string().optional().describe('City name or slug, e.g. "Paris", "casablanca", "New York"'),
  lat: z.number().min(-90).max(90).optional().describe('Latitude, if no city is given'),
  lng: z.number().min(-180).max(180).optional().describe('Longitude, if no city is given'),
  timezone: z.string().optional().describe('IANA timezone for lat/lng, e.g. "Europe/Paris". Defaults to the nearest known city timezone.'),
};

function resolve({ city, lat, lng, timezone }) {
  if (city) {
    const c = mq.getCity(city) || mq.searchCities(city, 1)[0];
    if (!c) throw new Error(`City not found: "${city}". Try search_cities, or pass lat/lng.`);
    return c;
  }
  if (typeof lat === 'number' && typeof lng === 'number') {
    const near = mq.nearestCity(lat, lng);
    return { lat, lng, timezone: timezone || near.timezone, nearest: near };
  }
  throw new Error('Provide either "city" or both "lat" and "lng".');
}

function parseDate(s) {
  if (!s) return new Date();
  const d = new Date(`${s}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) throw new Error(`Invalid date "${s}", expected YYYY-MM-DD`);
  return d;
}

const text = (obj) => ({ content: [{ type: 'text', text: JSON.stringify(obj, null, 2) }] });
const label = (loc) => (loc.name ? `${loc.name}, ${loc.country}` : `${loc.lat}, ${loc.lng} (near ${loc.nearest.name})`);
const pageOf = (loc) => loc.url || loc.nearest?.url || 'https://moustaqim.com/heure-priere/';

const server = new McpServer({ name: 'moustaqim', version });

server.registerTool('get_prayer_times', {
  title: 'Prayer times',
  description: 'Islamic prayer times (Fajr, sunrise, Dhuhr, Asr, Maghrib, Isha) for a city or coordinates on a given date, in local time.',
  inputSchema: {
    ...locationShape,
    date: z.string().optional().describe('YYYY-MM-DD, defaults to today'),
    method: methodEnum.optional().describe('Calculation method. UOIF (France), ISNA (North America, default), MWL (Europe), MAKKAH (Umm al-Qura), EGYPT, KARACHI (South Asia), TEHRAN'),
    asr: z.enum(['standard', 'hanafi']).optional().describe('Asr juristic method, default standard'),
  },
}, async (args) => {
  const loc = resolve(args);
  const r = mq.getPrayerTimes(loc, { date: parseDate(args.date), method: args.method || 'ISNA', asr: args.asr });
  return text({ location: label(loc), date: r.date, timezone: r.timezone, method: args.method || 'ISNA', times: r.times, full_timetable: pageOf(loc), attribution: SOURCE });
});

server.registerTool('get_next_prayer', {
  title: 'Next prayer',
  description: 'The next Islamic prayer for a city or coordinates, with its time and the minutes left.',
  inputSchema: { ...locationShape, method: methodEnum.optional(), asr: z.enum(['standard', 'hanafi']).optional() },
}, async (args) => {
  const loc = resolve(args);
  const n = mq.nextPrayer(loc, { method: args.method || 'ISNA', asr: args.asr });
  return text({ location: label(loc), ...n, full_timetable: pageOf(loc), attribution: SOURCE });
});

server.registerTool('get_qibla', {
  title: 'Qibla direction',
  description: 'Qibla direction (bearing in degrees from true north toward the Kaaba in Makkah) for a city or coordinates.',
  inputSchema: locationShape,
}, async (args) => {
  const loc = resolve(args);
  return text({ location: label(loc), ...mq.getQibla(loc), attribution: SOURCE });
});

server.registerTool('get_hijri_date', {
  title: 'Hijri date',
  description: 'Convert a Gregorian date to the Islamic (Hijri) calendar date. Tabular calendar; local moon sighting may differ by a day.',
  inputSchema: {
    date: z.string().optional().describe('YYYY-MM-DD, defaults to today'),
    adjust: z.number().int().min(-2).max(2).optional().describe('Day correction for local moon sighting'),
    lang: z.enum(['en', 'fr', 'ar']).optional().describe('Month name language, default en'),
  },
}, async ({ date, adjust, lang }) => {
  const d = date ? new Date(`${date}T12:00:00`) : new Date();
  const h = mq.toHijri(d, { adjust: adjust || 0, lang: lang || 'en' });
  return text({ gregorian: d.toISOString().slice(0, 10), hijri: h, calendar: 'https://moustaqim.com/calendrier/', attribution: 'Source: Moustaqim (https://moustaqim.com/calendrier/)' });
});

server.registerTool('search_cities', {
  title: 'Search cities',
  description: 'Search the 14,788 cities known to Moustaqim (accent-insensitive). Returns name, country, coordinates, timezone and timetable page.',
  inputSchema: { query: z.string().min(2), limit: z.number().int().min(1).max(25).optional() },
}, async ({ query, limit }) => {
  const list = mq.searchCities(query, limit || 10).map((c) => ({ name: c.name, country: c.country, slug: c.slug, lat: c.lat, lng: c.lng, timezone: c.timezone, timetable: c.url }));
  return text({ results: list, attribution: SOURCE });
});

await server.connect(new StdioServerTransport());
