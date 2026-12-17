import { Router } from 'express';
import { z } from 'zod';
import { store } from '../lib/store.js';
import { slugify } from '../lib/slug.js';
import { requireAdmin } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import type { Category, Product, Subcategory } from '../types.js';

export const categoriesRouter = Router();

const categorySchema = z.object({
  name: z.string().trim().min(2, 'Nom trop court').max(60),
  slug: z.string().optional(),
  description: z.string().optional(),
  icon: z
    .string()
    .regex(/^[a-z0-9-]{1,40}$/)
    .optional(),
  image: z.string().optional(),
  order: z.coerce.number().default(0),
  active: z.boolean().default(true),
});

const byOrder = (a: Category, b: Category) => a.order - b.order;

/** Refuse un lien (slug) déjà pris par une autre catégorie */
async function assertSlugFree(slug: string, exceptId?: string) {
  if (!slug) throw new HttpError(400, 'Nom invalide');
  const same = (await store.list<Category>('categories')).find((c) => c.slug === slug && c.id !== exceptId);
  if (same) throw new HttpError(409, `Le lien « ${slug} » est déjà utilisé par « ${same.name} »`);
}

categoriesRouter.get('/', async (req, res) => {
  const all = await store.list<Category>('categories');
  const list = req.user?.admin && req.query.all ? all : all.filter((c) => c.active);
  res.json(list.sort(byOrder));
});

categoriesRouter.post('/', requireAdmin, async (req, res) => {
  const data = categorySchema.parse(req.body);
  const slug = slugify(data.slug || data.name);
  await assertSlugFree(slug);
  const created = await store.create('categories', { ...data, slug });
  res.status(201).json(created);
});

categoriesRouter.put('/:id', requireAdmin, async (req, res) => {
  const data = categorySchema.parse(req.body);
  const id = String(req.params.id);
  if (!(await store.get('categories', id))) throw new HttpError(404, 'Catégorie introuvable');
  const slug = slugify(data.slug || data.name);
  await assertSlugFree(slug, id);
  await store.update('categories', id, { ...data, slug });
  res.json({ ok: true });
});

categoriesRouter.delete('/:id', requireAdmin, async (req, res) => {
  const id = String(req.params.id);
  const used = await store.list<Product>('products', [['categoryId', id]]);
  if (used.length) throw new HttpError(409, `Catégorie utilisée par ${used.length} produit(s)`);
  for (const s of await store.list<Subcategory>('subcategories', [['categoryId', id]])) await store.remove('subcategories', s.id);
  await store.remove('categories', id);
  res.json({ ok: true });
});
