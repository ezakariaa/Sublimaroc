import { Router } from 'express';
import { z } from 'zod';
import { store } from '../lib/store.js';
import { nowIso } from '../lib/slug.js';
import { round2 } from '../lib/pricing.js';
import { requireAdmin } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import type { Product, Purchase, PurchaseItem, Supplier } from '../types.js';

/** Achats de produits et de consommables : prix d'achat, quantités, fournisseur (réservé aux administrateurs) */
export const purchasesRouter = Router();

const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => v || undefined);

const itemSchema = z.object({
  type: z.enum(['produit', 'consommable']),
  label: z.string().trim().min(1, 'Désignation obligatoire pour chaque article').max(120),
  productId: optText(80),
  options: z.record(z.string().max(60), z.string().max(80)).optional(),
  unit: z.string().trim().min(1).max(20).default('pièce'),
  quantity: z.coerce.number().positive('La quantité doit être supérieure à 0').max(1_000_000),
  unitPrice: z.coerce.number().min(0, 'Prix unitaire invalide').max(10_000_000),
});

const schema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date d’achat invalide'),
  supplierId: z.string().min(1, 'Choisissez un fournisseur'),
  invoiceRef: optText(60),
  items: z.array(itemSchema).min(1, 'Ajoutez au moins un article').max(200),
  shipping: z.coerce.number().min(0).max(10_000_000).default(0),
  paymentStatus: z.enum(['paye', 'partiel', 'a-payer']).default('paye'),
  amountPaid: z.coerce.number().min(0).max(100_000_000).default(0),
  paymentMethod: optText(40),
  notes: optText(1000),
});

/** Valide la saisie et recalcule les totaux côté serveur */
async function build(body: unknown) {
  const data = schema.parse(body);
  const supplier = await store.get<Supplier>('suppliers', data.supplierId);
  if (!supplier) throw new HttpError(400, 'Fournisseur introuvable');
  // Un article de type produit vient du catalogue : produit, sous-catégorie et variante
  const ids = [...new Set(data.items.filter((i) => i.type === 'produit' && i.productId).map((i) => i.productId!))];
  const products = new Map(
    (await Promise.all(ids.map((id) => store.get<Product>('products', id)))).filter((p): p is Product => !!p).map((p) => [p.id, p]),
  );
  const items: PurchaseItem[] = data.items.map((i, n) => {
    const item: PurchaseItem = {
      type: i.type,
      label: i.label,
      unit: i.unit,
      quantity: round2(i.quantity),
      unitPrice: round2(i.unitPrice),
      lineTotal: round2(i.quantity * i.unitPrice),
    };
    if (i.type !== 'produit') return item;
    const product = i.productId ? products.get(i.productId) : undefined;
    if (!product) throw new HttpError(400, `Article ${n + 1} : choisissez le produit dans le catalogue`);
    item.productId = product.id;
    item.label = product.name;
    item.categoryId = product.categoryId;
    if (product.subcategoryId) item.subcategoryId = product.subcategoryId;
    const options: Record<string, string> = {};
    for (const [name, value] of Object.entries(i.options ?? {})) {
      if (!value) continue;
      const opt = product.options.find((o) => o.name === name);
      if (!opt?.values.some((v) => v.label === value)) {
        throw new HttpError(400, `Article ${n + 1} : « ${value} » n’est pas une valeur de l’option ${name} de ${product.name}`);
      }
      options[name] = value;
    }
    if (Object.keys(options).length) item.options = options;
    return item;
  });
  const subtotal = round2(items.reduce((s, i) => s + i.lineTotal, 0));
  const total = round2(subtotal + data.shipping);
  let amountPaid = data.paymentStatus === 'paye' ? total : 0;
  if (data.paymentStatus === 'partiel') {
    amountPaid = round2(data.amountPaid);
    if (amountPaid <= 0 || amountPaid >= total) {
      throw new HttpError(400, 'Paiement partiel : le montant payé doit être supérieur à 0 et inférieur au total');
    }
  }
  const purchase: Omit<Purchase, 'id' | 'number' | 'createdAt' | 'updatedAt'> = {
    date: data.date,
    supplierId: supplier.id,
    supplierName: supplier.name,
    items,
    subtotal,
    shipping: round2(data.shipping),
    total,
    paymentStatus: data.paymentStatus,
    amountPaid,
  };
  if (data.invoiceRef) purchase.invoiceRef = data.invoiceRef;
  if (data.paymentMethod) purchase.paymentMethod = data.paymentMethod;
  if (data.notes) purchase.notes = data.notes;
  return purchase;
}

purchasesRouter.use(requireAdmin);

purchasesRouter.get('/', async (_req, res) => {
  const all = await store.list<Purchase>('purchases');
  res.json(all.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)));
});

purchasesRouter.post('/', async (req, res) => {
  const data = await build(req.body);
  const seq = await store.nextSequence('purchases');
  const now = nowIso();
  const created = await store.create('purchases', {
    ...data,
    number: `AC${data.date.slice(2, 4)}${String(seq).padStart(5, '0')}`,
    createdAt: now,
    updatedAt: now,
  });
  res.status(201).json(created);
});

purchasesRouter.put('/:id', async (req, res) => {
  const id = String(req.params.id);
  const existing = await store.get<Purchase>('purchases', id);
  if (!existing) throw new HttpError(404, 'Achat introuvable');
  const data = await build(req.body);
  // Les champs facultatifs vidés doivent disparaître du document
  await store.update('purchases', id, {
    invoiceRef: '',
    paymentMethod: '',
    notes: '',
    ...data,
    updatedAt: nowIso(),
  });
  res.json({ ok: true });
});

purchasesRouter.delete('/:id', async (req, res) => {
  await store.remove('purchases', String(req.params.id));
  res.json({ ok: true });
});
