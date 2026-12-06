export type Method = 'UOIF' | 'ISNA' | 'MWL' | 'MAKKAH' | 'EGYPT' | 'KARACHI' | 'TEHRAN' | number;
export type Prayer = 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'sunset' | 'maghrib' | 'isha';
export interface City {
  slug: string; countrySlug: string; name: string; country: string; countryCode: string;
  lat: number; lng: number; population: number; timezone: string; url: string;
}
export interface Coordinates { lat: number; lng: number; timezone?: string; utcOffset?: number }
export type Location = string | City | Coordinates;
export interface Options { date?: Date; method?: Method; asr?: 'standard' | 'shafii' | 'hanafi' | number }
export interface PrayerTimes {
  date: string; timezone: string | null; utcOffset: number;
  times: Record<Prayer, string | null>; hours: Record<Prayer, number>;
  city: { name: string; country: string; url: string } | null; source: string;
}
export function getPrayerTimes(location: Location, opts?: Options): PrayerTimes;
export function nextPrayer(location: Location, opts?: Options): { prayer: Prayer; time: string; minutesLeft: number; tomorrow?: boolean };
export function getQibla(location: Location): { bearing: number; cardinal: string };
export function toHijri(date?: Date, opts?: { adjust?: number; lang?: 'fr' | 'en' | 'ar' }): { year: number; month: number; day: number; monthName: string } | null;
export function searchCities(query: string, limit?: number): City[];
export function getCity(slug: string, countrySlug?: string): City | null;
export function nearestCity(lat: number, lng: number): City | null;
export function citiesCount(): number;
export const METHODS: Record<string, number>;
export const PRAYERS: Prayer[];
