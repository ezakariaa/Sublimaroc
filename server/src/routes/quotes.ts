import { Router } from 'express';
import { z } from 'zod';
import { store } from '../lib/store.js';
import { nowIso } from '../lib/slug.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import type { Quote } from '../types.js';

export const quotesRouter = Router();

const quoteSchema = z.object({
  service: z.enum(['impression-3d', 'sublimation', 'impression-demande', 'grand-format', 'autre']),
  name: z.string().min(3, 'Nom requis'),
  phone: z.string().min(9, 'Téléphone requis').transform((s) => s.replace(/[\s.-]/g, '')),
  email: z.string().email().optional().or(z.literal('')),
  city: z.string().optional(),
  quantity: z.coerce.number().int().min(1).default(1),
  details: z.string().min(5, 'Décrivez votre besoin'),
  files: z.array(z.object({ name: z.string(), url: z.string() })).max(10).default([]),
  specs: z.record(z.union([z.string(), z.number()])).optional(),
  estimate: z.coerce.number().optional(),
  /** catégorie d'où vient la demande (bouton devis du menu Services) */
  category: z.string().trim().max(80).optional(),
});

quotesRouter.post('/', async (req, res) => {
  const data = quoteSchema.parse(req.body);
  const seq = await store.nextSequence('quotes');
  const now = nowIso();
  const quote: Omit<Quote, 'id'> = {
    ...data,
    email: data.email || undefined,
    number: `DV${new Date().getFullYear().toString().slice(2)}${String(seq).padStart(5, '0')}`,
    userId: req.user?.uid,
    status: 'new',
    createdAt: now,
    updatedAt: now,
  };
  const created = await store.create('quotes', quote);
  res.status(201).json({ id: created.id, number: created.number });
});

/** Devis envoyés par le client connecté */
quotesRouter.get('/mine', requireAuth, async (req, res) => {
  const quotes = await store.list<Quote>('quotes', [['userId', req.user!.uid]]);
  res.json(quotes.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
});

quotesRouter.get('/', requireAdmin, async (_req, res) => {
  const quotes = await store.list<Quote>('quotes');
  res.json(quotes.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
});

const updateSchema = z.object({
  status: z.enum(['new', 'quoted', 'accepted', 'rejected', 'done']),
  quotedPrice: z.coerce.number().nonnegative().optional(),
  adminNote: z.string().optional(),
});

quotesRouter.patch('/:id', requireAdmin, async (req, res) => {
  const id = String(req.params.id);
  if (!(await store.get('quotes', id))) throw new HttpError(404, 'Devis introuvable');
  const data = updateSchema.parse(req.body);
  await store.update('quotes', id, { ...data, updatedAt: nowIso() });
  res.json({ ok: true });
});
