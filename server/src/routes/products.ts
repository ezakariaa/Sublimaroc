import { Router } from 'express';
import { z } from 'zod';
import { store } from '../lib/store.js';
import { nowIso, slugify } from '../lib/slug.js';
import { requireAdmin } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import { productKind, type Category, type Product, type Subcategory } from '../types.js';

export const productsRouter = Router();

const productSchema = z.object({
  name: z.string().min(2),
  slug: z.string().optional(),
  shortDescription: z.string().optional(),
  description: z.string().default(''),
  categoryId: z.string().min(1),
  subcategoryId: z.string().default(''),
  kind: z.enum(['shop', 'print']).default('print'),
  images: z.array(z.string()).default([]),
  basePrice: z.coerce.number().nonnegative(),
  compareAtPrice: z.coerce.number().nonnegative().optional(),
  options: z
    .array(
      z.object({
        name: z.string().min(1),
        type: z.enum(['select', 'color']).default('select'),
        values: z
          .array(
            z.object({
              label: z.string().min(1),
              priceDelta: z.coerce.number().default(0),
              hex: z.string().optional(),
              icon: z
                .string()
                .regex(/^[a-z0-9-]{1,40}$/)
                .optional(),
              /** photos montrées sur la fiche quand le client choisit cette valeur */
              images: z.array(z.string().min(1).max(1000)).max(8, '8 photos maximum par valeur').optional(),
            }),
          )
          .min(1),
      }),
    )
    .default([]),
  quantityTiers: z.array(z.object({ min: z.coerce.number().int().min(1), price: z.coerce.number().nonnegative() })).default([]),
  minQty: z.coerce.number().int().min(1).default(1),
  personalization: z
    .object({ text: z.boolean(), image: z.boolean(), textLabel: z.string().optional() })
    .default({ text: false, image: false }),
  productionDays: z.string().optional(),
  tags: z.array(z.string()).default([]),
  featured: z.boolean().default(false),
  active: z.boolean().default(true),
});

function normalize(text: string) {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** Liste publique : ?category=slug&q=texte&sort=newest|price_asc|price_desc&featured=1&limit=8 */
productsRouter.get('/', async (req, res) => {
  const { category, sub, q, sort, featured, limit, min, max, kind } = req.query as Record<string, string | undefined>;
  const showAll = req.user?.admin && req.query.all;
  let products = await store.list<Product>('products');
  if (!showAll) products = products.filter((p) => p.active);

  if (category) {
    const cats = await store.list<Category>('categories', [['slug', category]]);
    const catId = cats[0]?.id;
    products = products.filter((p) => p.categoryId === catId);
    // ?sub=lien-de-la-sous-categorie (dans la catégorie demandée)
    if (sub && catId) {
      const subs = await store.list<Subcategory>('subcategories', [['categoryId', catId]]);
      const subId = subs.find((s) => s.slug === sub)?.id;
      products = products.filter((p) => p.subcategoryId === subId);
    }
  }
  if (featured) products = products.filter((p) => p.featured);
  if (kind === 'shop' || kind === 'print') products = products.filter((p) => productKind(p) === kind);
  if (min) products = products.filter((p) => p.basePrice >= Number(min));
  if (max) products = products.filter((p) => p.basePrice <= Number(max));
  if (q) {
    const needle = normalize(q);
    products = products.filter((p) =>
      normalize([p.name, p.shortDescription, p.description, ...(p.tags ?? [])].join(' ')).includes(needle),
    );
  }
  const sorters: Record<string, (a: Product, b: Product) => number> = {
    price_asc: (a, b) => a.basePrice - b.basePrice,
    price_desc: (a, b) => b.basePrice - a.basePrice,
    name: (a, b) => a.name.localeCompare(b.name, 'fr'),
    newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
  };
  products.sort(sorters[sort ?? 'newest'] ?? sorters.newest);
  if (limit) products = products.slice(0, Number(limit));
  res.json(products);
});

productsRouter.get('/:slug', async (req, res) => {
  const [product] = await store.list<Product>('products', [['slug', req.params.slug]]);
  if (!product || (!product.active && !req.user?.admin)) throw new HttpError(404, 'Produit introuvable');
  res.json(product);
});

async function ensureUniqueSlug(slug: string, exceptId?: string) {
  const existing = await store.list<Product>('products', [['slug', slug]]);
  if (existing.some((p) => p.id !== exceptId)) throw new HttpError(409, `Le lien « ${slug} » est déjà utilisé`);
}

/** La sous-catégorie choisie doit appartenir à la catégorie du produit */
async function checkSubcategory(data: { categoryId: string; subcategoryId: string }) {
  if (!data.subcategoryId) return;
  const sub = await store.get<Subcategory>('subcategories', data.subcategoryId);
  if (!sub || sub.categoryId !== data.categoryId) throw new HttpError(400, 'Sous-catégorie invalide pour cette catégorie');
}

productsRouter.post('/', requireAdmin, async (req, res) => {
  const data = productSchema.parse(req.body);
  await checkSubcategory(data);
  const slug = slugify(data.slug || data.name);
  await ensureUniqueSlug(slug);
  const created = await store.create('products', { ...data, slug, createdAt: nowIso(), updatedAt: nowIso() });
  res.status(201).json(created);
});

productsRouter.put('/:id', requireAdmin, async (req, res) => {
  const id = String(req.params.id);
  if (!(await store.get('products', id))) throw new HttpError(404, 'Produit introuvable');
  const data = productSchema.parse(req.body);
  await checkSubcategory(data);
  const slug = slugify(data.slug || data.name);
  await ensureUniqueSlug(slug, id);
  await store.update('products', id, { ...data, slug, updatedAt: nowIso() });
  res.json({ ok: true });
});

productsRouter.delete('/:id', requireAdmin, async (req, res) => {
  await store.remove('products', String(req.params.id));
  res.json({ ok: true });
});
