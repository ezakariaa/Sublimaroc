import type { Product, QuantityTier } from './types';

export const round2 = (n: number) => Math.round(n * 100) / 100;

/** Même logique que le serveur (le serveur reste la référence au moment de la commande) */
export function tierBasePrice(basePrice: number, tiers: QuantityTier[], qty: number) {
  let base = basePrice;
  for (const t of [...tiers].sort((a, b) => a.min - b.min)) if (qty >= t.min) base = t.price;
  return base;
}

export function optionsDelta(product: Product, selected: Record<string, string>) {
  return product.options.reduce((sum, opt) => {
    const v = opt.values.find((x) => x.label === selected[opt.name]);
    return sum + (v?.priceDelta ?? 0);
  }, 0);
}

export function unitPrice(product: Product, qty: number, selected: Record<string, string>) {
  return round2(tierBasePrice(product.basePrice, product.quantityTiers, qty) + optionsDelta(product, selected));
}

/** Prix « à partir de » affiché sur les cartes produits */
export function startingPrice(product: Product) {
  const tierMin = product.quantityTiers.length ? Math.min(...product.quantityTiers.map((t) => t.price)) : product.basePrice;
  return Math.min(product.basePrice, tierMin);
}
