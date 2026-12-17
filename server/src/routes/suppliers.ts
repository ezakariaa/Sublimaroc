import { Router } from 'express';
import { z } from 'zod';
import { store } from '../lib/store.js';
import { nowIso } from '../lib/slug.js';
import { requireAdmin } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import type { Purchase, Supplier } from '../types.js';

/** Fournisseurs de produits et de consommables (réservé aux administrateurs) */
export const suppliersRouter = Router();

const opt = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => v || undefined);

const supplierSchema = z.object({
  name: z.string().trim().min(2, 'Nom du fournisseur obligatoire').max(80),
  contact: opt(80),
  phone: opt(30),
  email: opt(120).refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'E-mail du fournisseur invalide'),
  address: opt(160),
  city: opt(60),
  ice: opt(30),
  notes: opt(500),
  logo: opt(300).refine((v) => !v || /^\/api\/files\/[A-Za-z0-9_-]+$|^https:\/\//.test(v), 'Logo invalide'),
});

suppliersRouter.use(requireAdmin);

/** Refuse un nom déjà pris (sans tenir compte des majuscules) */
async function assertUnique(name: string, exceptId?: string) {
  const all = await store.list<Supplier>('suppliers');
  const key = name.trim().toLowerCase();
  if (all.some((s) => s.id !== exceptId && s.name.trim().toLowerCase() === key)) {
    throw new HttpError(409, `Le fournisseur « ${name} » existe déjà`);
  }
}

suppliersRouter.get('/', async (_req, res) => {
  const all = await store.list<Supplier>('suppliers');
  res.json(all.sort((a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' })));
});

suppliersRouter.post('/', async (req, res) => {
  const data = supplierSchema.parse(req.body);
  await assertUnique(data.name);
  const now = nowIso();
  const created = await store.create('suppliers', { ...data, createdAt: now, updatedAt: now });
  res.status(201).json(created);
});

suppliersRouter.put('/:id', async (req, res) => {
  const id = String(req.params.id);
  if (!(await store.get('suppliers', id))) throw new HttpError(404, 'Fournisseur introuvable');
  const data = supplierSchema.parse(req.body);
  await assertUnique(data.name, id);
  // Un champ vidé remplace l'ancienne valeur au lieu de la conserver
  const cleared = { contact: '', phone: '', email: '', address: '', city: '', ice: '', notes: '', logo: '' };
  const filled = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined));
  await store.update('suppliers', id, { ...cleared, ...filled, updatedAt: nowIso() });
  // Le nom affiché dans les achats suit le fournisseur
  const linked = await store.list<Purchase>('purchases', [['supplierId', id]]);
  await Promise.all(linked.filter((p) => p.supplierName !== data.name).map((p) => store.update('purchases', p.id, { supplierName: data.name })));
  res.json({ ok: true });
});

suppliersRouter.delete('/:id', async (req, res) => {
  const id = String(req.params.id);
  const linked = await store.list<Purchase>('purchases', [['supplierId', id]]);
  if (linked.length) {
    const s = linked.length > 1 ? 's' : '';
    throw new HttpError(409, `Ce fournisseur a ${linked.length} achat${s} enregistré${s} : supprimez-les d’abord.`);
  }
  await store.remove('suppliers', id);
  res.json({ ok: true });
});
