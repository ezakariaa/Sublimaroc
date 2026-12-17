import { Router } from 'express';
import { z } from 'zod';
import { store } from '../lib/store.js';
import { nowIso, slugify } from '../lib/slug.js';
import { requireAdmin } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import type { Category, Product, Subcategory } from '../types.js';

/** Sous-catégories : titres affichés dans le méga-menu sous chaque catégorie (ex. « Cartes de visite PVC »).
 *  Les produits s'y rattachent par leur champ subcategoryId. */
export const subcategoriesRouter = Router();

const schema = z.object({
  categoryId: z.string().min(1),
  name: z.string().trim().min(2, 'Nom trop court').max(60, 'Nom trop long (60 caractères maximum)'),
  slug: z.string().optional(),
  order: z.coerce.number().default(0),
  active: z.boolean().default(true),
});

const byOrder = (a: Subcategory, b: Subcategory) => a.order - b.order || a.name.localeCompare(b.name, 'fr');

async function checkCategory(categoryId: string) {
  if (!(await store.get<Category>('categories', categoryId))) throw new HttpError(400, 'Catégorie introuvable');
}

/** Le lien doit être unique dans la catégorie (il sert dans /boutique/categorie?sous=lien) */
async function assertSlugFree(categoryId: string, slug: string, exceptId?: string) {
  if (!slug) throw new HttpError(400, 'Nom invalide');
  const same = (await store.list<Subcategory>('subcategories', [['categoryId', categoryId]])).find(
    (s) => s.slug === slug && s.id !== exceptId,
  );
  if (same) throw new HttpError(409, `« ${same.name} » existe déjà dans cette catégorie`);
}

/** Liste publique (visibles) ; ?all=1 pour l'admin ; ?category=id pour filtrer */
subcategoriesRouter.get('/', async (req, res) => {
  const { category } = req.query as Record<string, string | undefined>;
  let list = await store.list<Subcategory>('subcategories', category ? [['categoryId', category]] : []);
  if (!(req.user?.admin && req.query.all)) list = list.filter((s) => s.active);
  res.json(list.sort(byOrder));
});

subcategoriesRouter.post('/', requireAdmin, async (req, res) => {
  const data = schema.parse(req.body);
  await checkCategory(data.categoryId);
  const slug = slugify(data.slug || data.name);
  await assertSlugFree(data.categoryId, slug);
  const created = await store.create('subcategories', { ...data, slug, createdAt: nowIso(), updatedAt: nowIso() });
  res.status(201).json(created);
});

subcategoriesRouter.put('/:id', requireAdmin, async (req, res) => {
  const id = String(req.params.id);
  const current = await store.get<Subcategory>('subcategories', id);
  if (!current) throw new HttpError(404, 'Sous-catégorie introuvable');
  const data = schema.parse(req.body);
  if (data.categoryId !== current.categoryId) throw new HttpError(400, 'Une sous-catégorie ne change pas de catégorie');
  const slug = slugify(data.slug || data.name);
  await assertSlugFree(data.categoryId, slug, id);
  await store.update('subcategories', id, { ...data, slug, updatedAt: nowIso() });
  res.json({ ok: true });
});

/** Supprime la sous-catégorie ; ses produits restent dans la catégorie, sans sous-catégorie */
subcategoriesRouter.delete('/:id', requireAdmin, async (req, res) => {
  const id = String(req.params.id);
  const linked = await store.list<Product>('products', [['subcategoryId', id]]);
  for (const p of linked) await store.update('products', p.id, { subcategoryId: '', updatedAt: nowIso() });
  await store.remove('subcategories', id);
  res.json({ ok: true, detached: linked.length });
});
