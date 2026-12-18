import { round2 } from './pricing';
import type { Carrier } from './types';

/** « Salé », « sale », « SALÉ » → « sale » (même règle que le serveur) */
export function normalizeCity(name: string) {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Prix et délai d'un transporteur pour une ville ; null s'il ne la dessert pas */
export function shippingQuote(carrier: Carrier, city: string, subtotal: number) {
  const wanted = normalizeCity(city);
  if (!wanted) return null;
  const zone = carrier.zones.find((z) => z.cities.some((c) => normalizeCity(c) === wanted));
  if (!zone) return null;
  const free = carrier.freeFrom !== null && subtotal >= carrier.freeFrom;
  return { price: free ? 0 : round2(zone.price), delay: zone.delay || carrier.delay, free, zonePrice: zone.price };
}

/** « Rabat, Salé\nTémara » → villes uniques, sans espaces en trop */
export function parseCities(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of text.split(/[,\n;]/)) {
    const city = raw.trim().replace(/\s+/g, ' ');
    const key = normalizeCity(city);
    if (city && key && !seen.has(key)) {
      seen.add(key);
      out.push(city);
    }
  }
  return out;
}
