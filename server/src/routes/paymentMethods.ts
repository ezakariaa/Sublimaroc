import { Router } from 'express';
import { z } from 'zod';
import { store } from '../lib/store.js';
import { nowIso } from '../lib/slug.js';
import { requireAdmin } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import type { PaymentMethod } from '../types.js';

/**
 * Modes de paiement (collection `paymentMethods`).
 * Lecture publique des modes actifs ; création et modification réservées aux administrateurs.
 * Sans mode actif, le site garde « à la livraison » et « virement bancaire ».
 */
export const paymentMethodsRouter = Router();

const methodSchema = z.object({
  name: z.string().trim().min(1, 'Le nom du mode de paiement est obligatoire').max(80),
  description: z.string().trim().max(300).default(''),
  kind: z.enum(['cod', 'transfer', 'other']).default('other'),
  icon: z
    .string()
    .trim()
    .max(40)
    .regex(/^bi-[a-z0-9-]+$/, 'Icône invalide')
    .default('bi-wallet2'),
  instructions: z.string().trim().max(1500).default(''),
  active: z.boolean().default(true),
  order: z.number().int().min(0).max(999).default(0),
});

const sortMethods = (list: PaymentMethod[]) =>
  list.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'fr'));

paymentMethodsRouter.get('/', async (req, res) => {
  const all = await store.list<PaymentMethod>('paymentMethods');
  const showAll = req.user?.admin && req.query.all;
  res.json(sortMethods(showAll ? all : all.filter((m) => m.active)));
});

paymentMethodsRouter.post('/', requireAdmin, async (req, res) => {
  const data = methodSchema.parse(req.body);
  const now = nowIso();
  const created = await store.create('paymentMethods', { ...data, createdAt: now, updatedAt: now });
  res.status(201).json(created);
});

paymentMethodsRouter.put('/:id', requireAdmin, async (req, res) => {
  const id = String(req.params.id);
  if (!(await store.get('paymentMethods', id))) throw new HttpError(404, 'Mode de paiement introuvable');
  const data = methodSchema.parse(req.body);
  await store.update('paymentMethods', id, { ...data, updatedAt: nowIso() });
  res.json({ ok: true });
});

/** Activer / désactiver ou changer l'ordre depuis la liste */
paymentMethodsRouter.patch('/:id', requireAdmin, async (req, res) => {
  const id = String(req.params.id);
  if (!(await store.get('paymentMethods', id))) throw new HttpError(404, 'Mode de paiement introuvable');
  const data = z.object({ active: z.boolean().optional(), order: z.number().int().min(0).max(999).optional() }).parse(req.body);
  await store.update('paymentMethods', id, { ...data, updatedAt: nowIso() });
  res.json({ ok: true });
});

paymentMethodsRouter.delete('/:id', requireAdmin, async (req, res) => {
  await store.remove('paymentMethods', String(req.params.id));
  res.json({ ok: true });
});
