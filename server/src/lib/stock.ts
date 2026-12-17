import { store } from './store.js';
import { round2 } from './pricing.js';
import { slugify } from './slug.js';
import type { Order, Purchase, PurchaseItem, StockMovement, StockSetting } from '../types.js';

/** Commandes qui font sortir la marchandise du stock */
export const SOLD_STATUSES = new Set(['confirmed', 'in_production', 'shipped', 'delivered']);

/** Partie « variante » de la clé : options triées par nom (ex. anse-rouge) */
const variantKey = (options?: Record<string, string>) =>
  Object.entries(options ?? {})
    .filter(([, v]) => v)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${slugify(k)}-${slugify(v)}`)
    .join('--');

/** Clé d'un article en stock : produit du catalogue et sa variante, sinon le type et la désignation */
export const stockKey = (i: Pick<PurchaseItem, 'productId' | 'type' | 'label' | 'options'>) =>
  i.productId ? [`p-${i.productId}`, variantKey(i.options)].filter(Boolean).join('--') : `${i.type}-${slugify(i.label)}`;

/** Produit d'une clé de stock (p-{id} ou p-{id}--variante) */
export const productIdOfKey = (key: string) => (key.startsWith('p-') ? key.slice(2).split('--')[0] : null);

/**
 * Article du stock qui correspond à une ligne de commande : même produit et variante compatible.
 * Une variante achetée sans préciser une option (ex. « Anse » seulement) accepte toutes ses valeurs ;
 * quand plusieurs conviennent, la plus précise l'emporte.
 */
export function matchOrderLine<T extends { productId?: string; options?: Record<string, string> }>(
  candidates: T[],
  line: { productId: string; options?: Record<string, string> },
): T | undefined {
  let best: T | undefined;
  let bestSize = -1;
  for (const c of candidates) {
    if (c.productId !== line.productId) continue;
    const entries = Object.entries(c.options ?? {});
    if (!entries.every(([k, v]) => line.options?.[k] === v)) continue;
    if (entries.length > bestSize) {
      best = c;
      bestSize = entries.length;
    }
  }
  return best;
}

export interface StockItem {
  key: string;
  label: string;
  type: PurchaseItem['type'];
  productId?: string;
  subcategoryId?: string;
  options?: Record<string, string>;
  unit: string;
  /** quantités achetées */
  purchased: number;
  /** vendues dans les commandes clients (articles reliés au catalogue) */
  sold: number;
  /** sorties manuelles : consommation, perte, casse… */
  used: number;
  /** entrées manuelles et corrections d'inventaire (positives ou négatives) */
  adjusted: number;
  quantity: number;
  /** coût moyen pondéré d'achat (hors livraison) */
  avgCost: number;
  value: number;
  lastPurchase?: string;
  lastPrice?: number;
  suppliers: string[];
  minQty: number;
  status: 'ok' | 'low' | 'out';
}

/** Stock calculé à partir des achats, des commandes et des mouvements manuels */
export async function computeStock(): Promise<StockItem[]> {
  const [purchases, orders, movements, settings] = await Promise.all([
    store.list<Purchase>('purchases'),
    store.list<Order>('orders'),
    store.list<StockMovement>('stockMovements'),
    store.list<StockSetting>('stockSettings'),
  ]);

  const map = new Map<string, StockItem & { costQty: number; costSum: number }>();
  const sorted = [...purchases].sort((a, b) => a.date.localeCompare(b.date));
  for (const p of sorted) {
    for (const i of p.items) {
      const key = stockKey(i);
      let it = map.get(key);
      if (!it) {
        it = {
          key,
          label: i.label,
          type: i.type,
          productId: i.productId,
          subcategoryId: i.subcategoryId,
          options: i.options,
          unit: i.unit,
          purchased: 0,
          sold: 0,
          used: 0,
          adjusted: 0,
          quantity: 0,
          avgCost: 0,
          value: 0,
          suppliers: [],
          minQty: 0,
          status: 'ok',
          costQty: 0,
          costSum: 0,
        };
        map.set(key, it);
      }
      it.purchased += i.quantity;
      it.costQty += i.quantity;
      it.costSum += i.lineTotal;
      // Désignation, unité et prix du dernier achat
      it.label = i.label;
      if (i.subcategoryId) it.subcategoryId = i.subcategoryId;
      it.unit = i.unit;
      it.lastPurchase = p.date;
      it.lastPrice = i.unitPrice;
      if (!it.suppliers.includes(p.supplierName)) it.suppliers.push(p.supplierName);
    }
  }

  const linked = [...map.values()].filter((it) => it.productId);
  for (const o of orders) {
    if (!SOLD_STATUSES.has(o.status)) continue;
    for (const line of o.items) {
      const it = matchOrderLine(linked, line);
      if (it) it.sold += line.qty;
    }
  }

  for (const m of movements) {
    const it = map.get(m.key);
    if (!it) continue;
    if (m.kind === 'sortie') it.used += m.quantity;
    else it.adjusted += m.quantity;
  }

  const minByKey = new Map(settings.map((s) => [s.id, s.minQty]));
  return [...map.values()]
    .map(({ costQty, costSum, ...it }) => {
      const quantity = round2(it.purchased - it.sold - it.used + it.adjusted);
      const avgCost = costQty ? round2(costSum / costQty) : 0;
      const minQty = minByKey.get(it.key) ?? 0;
      return {
        ...it,
        purchased: round2(it.purchased),
        used: round2(it.used),
        adjusted: round2(it.adjusted),
        quantity,
        avgCost,
        value: round2(Math.max(0, quantity) * avgCost),
        minQty,
        status: quantity <= 0 ? 'out' : minQty > 0 && quantity <= minQty ? 'low' : 'ok',
      } satisfies StockItem;
    })
    .sort((a, b) => a.label.localeCompare(b.label, 'fr', { sensitivity: 'base' }));
}
