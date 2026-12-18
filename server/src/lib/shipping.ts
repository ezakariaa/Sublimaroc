import { config } from '../config.js';
import { round2 } from './pricing.js';
import type { Carrier } from '../types.js';

/** « Salé », « sale », « SALÉ » → « sale » : comparaison des villes sans accents ni casse */
export function normalizeCity(name: string) {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Prix et délai d'un transporteur pour une ville et un sous-total de panier,
 * ou null quand le transporteur ne dessert pas cette ville.
 */
export function shippingQuote(carrier: Carrier, city: string, subtotal: number) {
  const wanted = normalizeCity(city);
  if (!wanted) return null;
  const zone = carrier.zones.find((z) => z.cities.some((c) => normalizeCity(c) === wanted));
  if (!zone) return null;
  const free = carrier.freeFrom !== null && subtotal >= carrier.freeFrom;
  return { price: free ? 0 : round2(zone.price), delay: zone.delay || carrier.delay, free };
}

/** Règle d'avant les transporteurs : forfait, gratuit au-delà d'un seuil (variables d'environnement) */
export function defaultShipping(subtotal: number) {
  return subtotal >= config.freeShippingThreshold ? 0 : config.shippingFee;
}
