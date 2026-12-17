import { Router } from 'express';
import { z } from 'zod';
import { store } from '../lib/store.js';
import { nowIso } from '../lib/slug.js';
import { requireAdmin } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import type { OptionSet } from '../types.js';

/**
 * Bibliothèque d'options réutilisables (Couleurs, Tailles, Finitions…).
 * Un produit en garde une copie : ajuster un prix sur un produit ne change pas la bibliothèque.
 */
export const optionsRouter = Router();

const optionSetSchema = z.object({
  name: z.string().trim().min(1, 'Titre obligatoire').max(60),
  type: z.enum(['select', 'color']).default('select'),
  values: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(60),
        hex: z
          .string()
          .regex(/^#[0-9a-fA-F]{6}$/)
          .optional(),
        icon: z
          .string()
          .regex(/^[a-z0-9-]{1,40}$/)
          .optional(),
      }),
    )
    .min(1, 'Ajoutez au moins une valeur')
    .max(100),
});

const parse = (body: unknown) => {
  const data = optionSetSchema.parse(body);
  const seen = new Set<string>();
  for (const v of data.values) {
    const key = v.label.toLowerCase();
    if (seen.has(key)) throw new HttpError(400, `Valeur en double : « ${v.label} »`);
    seen.add(key);
    if (data.type !== 'color') delete v.hex;
    else delete v.icon;
  }
  return data;
};

optionsRouter.use(requireAdmin);

optionsRouter.get('/', async (_req, res) => {
  const all = await store.list<OptionSet>('options');
  res.json(all.sort((a, b) => a.name.localeCompare(b.name, 'fr')));
});

optionsRouter.post('/', async (req, res) => {
  const data = parse(req.body);
  const now = nowIso();
  const created = await store.create('options', { ...data, createdAt: now, updatedAt: now });
  res.status(201).json(created);
});

optionsRouter.put('/:id', async (req, res) => {
  const id = String(req.params.id);
  if (!(await store.get('options', id))) throw new HttpError(404, 'Option introuvable');
  const data = parse(req.body);
  await store.update('options', id, { ...data, updatedAt: nowIso() });
  res.json({ ok: true });
});

optionsRouter.delete('/:id', async (req, res) => {
  await store.remove('options', String(req.params.id));
  res.json({ ok: true });
});
