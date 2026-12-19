import { Router } from 'express';
import { z } from 'zod';
import { store } from '../lib/store.js';
import { nowIso } from '../lib/slug.js';
import { normalizeCity } from '../lib/shipping.js';
import { requireAdmin } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import type { Carrier } from '../types.js';

/**
 * Transporteurs & livraison (collection `carriers`).
 * Chaque transporteur a des zones tarifaires : une zone = des villes au même prix (et un délai).
 * Lecture publique des transporteurs actifs ; le reste est réservé aux administrateurs.
 */
export const carriersRouter = Router();

const zoneSchema = z.object({
  id: z.string().trim().min(1).max(80),
  cities: z
    .array(z.string().trim().min(1).max(120))
    .min(1, 'Chaque zone doit contenir au moins une ville')
    .max(3000),
  price: z.number().min(0).max(100_000),
  delay: z.string().trim().max(120).default(''),
});

const carrierSchema = z
  .object({
    name: z.string().trim().min(1, 'Le nom du transporteur est obligatoire').max(120),
    description: z.string().trim().max(1000).default(''),
    delay: z.string().trim().max(120).default(''),
    freeFrom: z.number().min(0).max(1_000_000).nullable().default(null),
    zones: z.array(zoneSchema).min(1, 'Ajoutez au moins une zone avec ses villes et son prix').max(500),
    trackingUrl: z
      .string()
      .trim()
      .max(500)
      .default('')
      .refine((v) => !v || /^https?:\/\//.test(v), 'Le lien de suivi doit commencer par http:// ou https://'),
    active: z.boolean().default(true),
    order: z.number().int().min(0).max(999).default(0),
  })
  .superRefine((c, ctx) => {
    // Une ville ne peut appartenir qu'à une seule zone du transporteur
    const seen = new Map<string, string>();
    for (const zone of c.zones) {
      for (const city of zone.cities) {
        const key = normalizeCity(city);
        if (seen.has(key)) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: `« ${city} » figure dans deux zones. Gardez-la dans une seule zone.` });
          return;
        }
        seen.set(key, city);
      }
    }
  });

const sortCarriers = (list: Carrier[]) =>
  list.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'fr'));

carriersRouter.get('/', async (req, res) => {
  const all = await store.list<Carrier>('carriers');
  const showAll = req.user?.admin && req.query.all;
  res.json(sortCarriers(showAll ? all : all.filter((c) => c.active)));
});

carriersRouter.post('/', requireAdmin, async (req, res) => {
  const data = carrierSchema.parse(req.body);
  const now = nowIso();
  const created = await store.create('carriers', { ...data, createdAt: now, updatedAt: now });
  res.status(201).json(created);
});

/** Ordre d'affichage (glisser-déposer) : liste complète des identifiants dans le nouvel ordre */
carriersRouter.put('/order', requireAdmin, async (req, res) => {
  const { ids } = z.object({ ids: z.array(z.string().min(1).max(80)).min(1).max(200) }).parse(req.body);
  const now = nowIso();
  for (const [index, id] of ids.entries()) {
    if (await store.get('carriers', id)) await store.update('carriers', id, { order: index, updatedAt: now });
  }
  res.json({ ok: true });
});

carriersRouter.put('/:id', requireAdmin, async (req, res) => {
  const id = String(req.params.id);
  if (!(await store.get('carriers', id))) throw new HttpError(404, 'Transporteur introuvable');
  const data = carrierSchema.parse(req.body);
  await store.update('carriers', id, { ...data, updatedAt: nowIso() });
  res.json({ ok: true });
});

/** Activer / désactiver depuis la liste */
carriersRouter.patch('/:id', requireAdmin, async (req, res) => {
  const id = String(req.params.id);
  if (!(await store.get('carriers', id))) throw new HttpError(404, 'Transporteur introuvable');
  const data = z.object({ active: z.boolean() }).parse(req.body);
  await store.update('carriers', id, { ...data, updatedAt: nowIso() });
  res.json({ ok: true });
});

carriersRouter.delete('/:id', requireAdmin, async (req, res) => {
  await store.remove('carriers', String(req.params.id));
  res.json({ ok: true });
});
