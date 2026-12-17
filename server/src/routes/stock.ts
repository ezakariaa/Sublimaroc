import { Router } from 'express';
import { z } from 'zod';
import { store } from '../lib/store.js';
import { nowIso } from '../lib/slug.js';
import { round2 } from '../lib/pricing.js';
import { computeStock, matchOrderLine, productIdOfKey, SOLD_STATUSES, stockKey } from '../lib/stock.js';
import { requireAdmin } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import type { Order, Purchase, StockMovement } from '../types.js';

/** Suivi du stock des produits et consommables achetés (réservé aux administrateurs) */
export const stockRouter = Router();
stockRouter.use(requireAdmin);

stockRouter.get('/', async (_req, res) => {
  res.json(await computeStock());
});

const movementSchema = z.object({
  key: z.string().min(1).max(200),
  /** sortie : consommation, perte… ; entree : ajout manuel ; inventaire : quantité comptée */
  kind: z.enum(['sortie', 'entree', 'inventaire']),
  quantity: z.coerce.number().min(0, 'Quantité invalide').max(1_000_000),
  reason: z.string().trim().max(40).optional(),
  note: z
    .string()
    .trim()
    .max(300)
    .optional()
    .transform((v) => v || undefined),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date invalide'),
});

stockRouter.post('/movements', async (req, res) => {
  const data = movementSchema.parse(req.body);
  const item = (await computeStock()).find((i) => i.key === data.key);
  if (!item) throw new HttpError(404, 'Article introuvable dans le stock');

  let quantity = round2(data.quantity);
  let kind: StockMovement['kind'] = data.kind;
  if (data.kind === 'inventaire') {
    // On enregistre l'écart entre le comptage et le stock calculé
    quantity = round2(data.quantity - item.quantity);
    if (quantity === 0) return res.json({ ok: true, unchanged: true });
  } else {
    if (quantity <= 0) throw new HttpError(400, 'La quantité doit être supérieure à 0');
    if (data.kind === 'sortie' && quantity > Math.max(0, item.quantity)) {
      const unit = Math.abs(item.quantity) >= 2 && !/(kg|m²|s|x)$/i.test(item.unit) ? (/eau$/i.test(item.unit) ? `${item.unit}x` : `${item.unit}s`) : item.unit;
      throw new HttpError(400, `Stock insuffisant : il reste ${item.quantity.toLocaleString('fr-FR')} ${unit}`);
    }
  }
  if (kind === 'entree' && quantity < 0) kind = 'inventaire';

  const now = nowIso();
  const movement: Omit<StockMovement, 'id'> = {
    key: data.key,
    label: item.label,
    kind,
    quantity,
    date: data.date,
    createdAt: now,
  };
  if (data.reason) movement.reason = data.reason;
  if (data.note) movement.note = data.note;
  const created = await store.create('stockMovements', movement);
  res.status(201).json(created);
});

stockRouter.delete('/movements/:id', async (req, res) => {
  await store.remove('stockMovements', String(req.params.id));
  res.json({ ok: true });
});

const settingSchema = z.object({ minQty: z.coerce.number().min(0).max(1_000_000) });

/** Seuil d'alerte d'un article (document `stockSettings/{clé}`) */
stockRouter.put('/:key/settings', async (req, res) => {
  const key = String(req.params.key);
  const { minQty } = settingSchema.parse(req.body);
  const existing = await store.get('stockSettings', key);
  if (existing) await store.update('stockSettings', key, { minQty, updatedAt: nowIso() });
  else await store.create('stockSettings', { minQty, updatedAt: nowIso() }, key);
  res.json({ ok: true });
});

/** Historique d'un article : achats, ventes et mouvements manuels, du plus récent au plus ancien */
stockRouter.get('/:key/history', async (req, res) => {
  const key = String(req.params.key);
  const [purchases, orders, movements] = await Promise.all([
    store.list<Purchase>('purchases'),
    store.list<Order>('orders'),
    store.list<StockMovement>('stockMovements', [['key', key]]),
  ]);
  const productId = productIdOfKey(key);
  const rows: { id: string; date: string; kind: string; quantity: number; label: string; ref?: string; unitPrice?: number; removable?: boolean }[] = [];
  // Variantes achetées du même produit, pour attribuer chaque vente à la bonne
  const variants = new Map<string, { key: string; productId?: string; options?: Record<string, string> }>();
  for (const p of purchases) {
    for (const i of p.items) {
      const k = stockKey(i);
      if (productId && i.productId === productId) variants.set(k, { key: k, productId: i.productId, options: i.options });
      if (k !== key) continue;
      rows.push({ id: `${p.id}-${rows.length}`, date: p.date, kind: 'achat', quantity: i.quantity, label: p.supplierName, ref: p.number, unitPrice: i.unitPrice });
    }
  }
  if (productId) {
    for (const o of orders) {
      if (!SOLD_STATUSES.has(o.status)) continue;
      const candidates = [...variants.values()];
      const qty = o.items.filter((l) => matchOrderLine(candidates, l)?.key === key).reduce((s, l) => s + l.qty, 0);
      if (qty) rows.push({ id: o.id, date: o.createdAt.slice(0, 10), kind: 'vente', quantity: -qty, label: o.customer.name, ref: o.number });
    }
  }
  for (const m of movements) {
    rows.push({
      id: m.id,
      date: m.date,
      kind: m.kind,
      quantity: m.kind === 'sortie' ? -m.quantity : m.quantity,
      label: [m.reason, m.note].filter(Boolean).join(' · '),
      removable: true,
    });
  }
  res.json(rows.sort((a, b) => b.date.localeCompare(a.date)));
});
