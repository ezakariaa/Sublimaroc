import { config } from '../config.js';
import type { Product } from '../types.js';

export const round2 = (n: number) => Math.round(n * 100) / 100;

export class PricingError extends Error {}

/** Prix unitaire = palier de quantité (ou prix de base) + suppléments d'options */
export function computeUnitPrice(product: Product, qty: number, selected: Record<string, string>): number {
  let base = product.basePrice;
  for (const tier of [...(product.quantityTiers ?? [])].sort((a, b) => a.min - b.min)) {
    if (qty >= tier.min) base = tier.price;
  }
  let delta = 0;
  for (const opt of product.options ?? []) {
    const value = opt.values.find((v) => v.label === selected[opt.name]);
    if (!value) throw new PricingError(`Veuillez choisir « ${opt.name} » pour ${product.name}`);
    delta += value.priceDelta ?? 0;
  }
  return round2(base + delta);
}

export function computeShipping(subtotal: number): number {
  return subtotal >= config.freeShippingThreshold ? 0 : config.shippingFee;
}
