import { Router } from 'express';
import { z } from 'zod';
import { store } from '../lib/store.js';
import { nowIso } from '../lib/slug.js';
import { requireAdmin } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import type { HeroBanner } from '../types.js';

/**
 * Bannières du hero de l'accueil (collection `banners`).
 * Lecture publique des bannières actives ; tout le reste est réservé aux administrateurs.
 */
export const bannersRouter = Router();

const text = (max: number) => z.string().trim().max(max).default('');

const bannerSchema = z.object({
  tag: text(60),
  title: z.string().trim().min(1, 'Le titre est obligatoire').max(120),
  highlight: text(80),
  description: text(320),
  /** Prix affiché sur la bannière (facultatif : null = pas de prix) */
  price: z.number().min(0).max(1_000_000).nullable().default(null),
  priceMode: z.enum(['from', 'quantity', 'unit', 'm2', 'fixed', 'custom']).default('from'),
  /** Unité libre quand priceMode = custom (« 100 cartes », « ml »…) */
  priceUnit: text(24),
  /** Précision sous le prix (« livraison comprise », « dès 50 pièces »…) */
  priceNote: text(70),
  /** Style du prix : encart sous le texte, pastille ronde, étiquette suspendue ou ruban en coin */
  priceStyle: z.enum(['card', 'stamp', 'tag', 'ribbon']).default('tag'),
  image: z
    .string()
    .trim()
    .max(300)
    .default('')
    .refine((v) => !v || /^\/api\/files\/[A-Za-z0-9_-]+$|^https:\/\//.test(v), 'Image invalide'),
  /** Assombrissement de l'image de fond (0 à 90 %), pour garder le texte lisible */
  overlay: z.number().int().min(0).max(90).default(55),
  active: z.boolean().default(true),
  order: z.number().int().min(0).max(999).default(0),
});

const sortBanners = (list: HeroBanner[]) =>
  list.sort((a, b) => a.order - b.order || a.createdAt.localeCompare(b.createdAt));

bannersRouter.get('/', async (req, res) => {
  const all = await store.list<HeroBanner>('banners');
  const showAll = req.user?.admin && req.query.all;
  res.json(sortBanners(showAll ? all : all.filter((b) => b.active)));
});

bannersRouter.post('/', requireAdmin, async (req, res) => {
  const data = bannerSchema.parse(req.body);
  const now = nowIso();
  const created = await store.create('banners', { ...data, createdAt: now, updatedAt: now });
  res.status(201).json(created);
});

bannersRouter.put('/:id', requireAdmin, async (req, res) => {
  const id = String(req.params.id);
  if (!(await store.get('banners', id))) throw new HttpError(404, 'Bannière introuvable');
  const data = bannerSchema.parse(req.body);
  await store.update('banners', id, { ...data, updatedAt: nowIso() });
  res.json({ ok: true });
});

/** Changement rapide (activer / masquer, position) depuis la liste */
bannersRouter.patch('/:id', requireAdmin, async (req, res) => {
  const id = String(req.params.id);
  if (!(await store.get('banners', id))) throw new HttpError(404, 'Bannière introuvable');
  const data = bannerSchema.pick({ active: true, order: true }).partial().parse(req.body);
  await store.update('banners', id, { ...data, updatedAt: nowIso() });
  res.json({ ok: true });
});

bannersRouter.delete('/:id', requireAdmin, async (req, res) => {
  await store.remove('banners', String(req.params.id));
  res.json({ ok: true });
});
