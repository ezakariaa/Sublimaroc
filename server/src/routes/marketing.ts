import { Router } from 'express';
import { z } from 'zod';
import { ANALYTICS_COL, bumpDay, decodeKey, type AnalyticsDay } from '../lib/analytics.js';
import { siteUrl } from '../lib/notify.js';
import { round2 } from '../lib/pricing.js';
import { store } from '../lib/store.js';
import { requireAdmin } from '../middleware/auth.js';
import type { Category, Order, Product } from '../types.js';

/** Jour au fuseau du Maroc, AAAA-MM-JJ */
export const moroccoDay = (d: Date = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Casablanca', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);

const BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|whatsapp|curl|wget|python|node-fetch|axios/i;

function deviceOf(ua: string) {
  if (/ipad|tablet/i.test(ua)) return 'Tablette';
  if (/mobi|android|iphone/i.test(ua)) return 'Mobile';
  return 'Ordinateur';
}

/** Pays et ville : en-tête x-nf-geo fourni par Netlify (JSON en base64) */
function geoOf(headers: Record<string, unknown>) {
  const raw = headers['x-nf-geo'];
  if (typeof raw === 'string' && raw) {
    try {
      const g = JSON.parse(Buffer.from(raw, 'base64').toString('utf8'));
      return { country: String(g?.country?.code || 'XX').toUpperCase(), city: String(g?.city || '') };
    } catch {
      /* en-tête illisible */
    }
  }
  const c = headers['x-country'];
  return { country: typeof c === 'string' && c ? c.toUpperCase() : 'XX', city: '' };
}

// ---------------------------------------------------------------- suivi public
export const trackRouter = Router();

const trackSchema = z.object({
  t: z.enum(['view', 'cart']),
  path: z.string().trim().max(160).regex(/^\//),
  productId: z.string().trim().max(60).optional(),
  newVisitor: z.boolean().optional(),
  newSession: z.boolean().optional(),
  source: z.string().trim().max(40).optional(),
  campaign: z.string().trim().max(60).optional(),
});

trackRouter.post('/', async (req, res) => {
  // Netlify peut arrêter la fonction dès la réponse : on enregistre d'abord, on répond ensuite
  const done = () => res.status(204).end();
  const ua = String(req.headers['user-agent'] ?? '');
  if (!ua || BOT.test(ua)) return done();
  const p = trackSchema.safeParse(req.body);
  if (!p.success) return done();
  const e = p.data;
  if (/^\/(admin|espace|connexion)/.test(e.path)) return done();
  const path = e.path.split('?')[0].replace(/\/+$/, '') || '/';
  const counters: Record<string, number> = {};
  const maps: Record<string, string[]> = {};
  if (e.t === 'view') {
    counters.views = 1;
    maps.pages = [path];
    if (e.productId) maps.productViews = [e.productId];
    if (e.newVisitor) counters.visitors = 1;
    if (e.newSession) {
      const geo = geoOf(req.headers);
      counters.sessions = 1;
      maps.countries = [geo.country];
      if (geo.country === 'MA' && geo.city) maps.cities = [geo.city];
      maps.sources = [e.source || 'Direct'];
      if (e.campaign) maps.campaigns = [e.campaign];
      maps.devices = [deviceOf(ua)];
    }
  } else {
    counters.carts = 1;
    if (e.productId) maps.productCarts = [e.productId];
  }
  try {
    await bumpDay(moroccoDay(), { counters, maps });
  } catch (err) {
    console.error('Suivi des visites :', (err as Error).message);
  }
  done();
});

// ---------------------------------------------------------------- admin
export const marketingRouter = Router();
marketingRouter.use(requireAdmin);

const sumMaps = (days: AnalyticsDay[], key: keyof AnalyticsDay) => {
  const out: Record<string, number> = {};
  for (const d of days) {
    const m = d[key] as Record<string, number> | undefined;
    if (!m) continue;
    for (const [k, n] of Object.entries(m)) {
      const name = decodeKey(k);
      out[name] = (out[name] ?? 0) + n;
    }
  }
  return out;
};
const top = (m: Record<string, number>, n: number) =>
  Object.entries(m)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([name, value]) => ({ name, value }));

marketingRouter.get('/analytics', async (req, res) => {
  const days = [7, 30, 90].includes(Number(req.query.days)) ? Number(req.query.days) : 30;
  const keys: string[] = [];
  for (let i = days * 2 - 1; i >= 0; i--) keys.push(moroccoDay(new Date(Date.now() - i * 86400000)));
  const [docs, orders, products] = await Promise.all([
    Promise.all(keys.map((k) => store.get<AnalyticsDay>(ANALYTICS_COL, k))),
    store.list<Order>('orders'),
    store.list<Product>('products'),
  ]);
  const byDay = new Map(keys.map((k, i) => [k, docs[i] ?? ({ id: k } as AnalyticsDay)]));
  const prevKeys = keys.slice(0, days);
  const curKeys = keys.slice(days);

  const validOrders = orders.filter((o) => o.status !== 'cancelled');
  const ordersByDay = new Map<string, Order[]>();
  for (const o of validOrders) {
    const k = moroccoDay(new Date(o.createdAt));
    if (!ordersByDay.has(k)) ordersByDay.set(k, []);
    ordersByDay.get(k)!.push(o);
  }

  const totalsOf = (ks: string[]) => {
    const t = { views: 0, visitors: 0, sessions: 0, carts: 0, orders: 0, revenue: 0, conversion: 0 };
    for (const k of ks) {
      const d = byDay.get(k)!;
      t.views += d.views ?? 0;
      t.visitors += d.visitors ?? 0;
      t.sessions += d.sessions ?? 0;
      t.carts += d.carts ?? 0;
      const os = ordersByDay.get(k) ?? [];
      t.orders += os.length;
      t.revenue += os.reduce((s, o) => s + o.total, 0);
    }
    t.revenue = round2(t.revenue);
    t.conversion = t.sessions ? round2((t.orders / t.sessions) * 100) : 0;
    return t;
  };

  const series = curKeys.map((k) => {
    const d = byDay.get(k)!;
    const os = ordersByDay.get(k) ?? [];
    return {
      date: k,
      views: d.views ?? 0,
      visitors: d.visitors ?? 0,
      sessions: d.sessions ?? 0,
      carts: d.carts ?? 0,
      orders: os.length,
      revenue: round2(os.reduce((s, o) => s + o.total, 0)),
    };
  });

  const cur = curKeys.map((k) => byDay.get(k)!);
  const pViews = sumMaps(cur, 'productViews');
  const pCarts = sumMaps(cur, 'productCarts');
  const pOrders: Record<string, { orders: number; qty: number; revenue: number }> = {};
  for (const k of curKeys)
    for (const o of ordersByDay.get(k) ?? []) {
      const seen = new Set<string>();
      for (const it of o.items) {
        const r = (pOrders[it.productId] ??= { orders: 0, qty: 0, revenue: 0 });
        if (!seen.has(it.productId)) r.orders++;
        seen.add(it.productId);
        r.qty += it.qty;
        r.revenue = round2(r.revenue + it.lineTotal);
      }
    }
  const ids = new Set([...Object.keys(pViews), ...Object.keys(pOrders)]);
  const byId = new Map(products.map((p) => [p.id, p]));
  const productRows = [...ids]
    .map((id) => {
      const p = byId.get(id);
      const views = pViews[id] ?? 0;
      const ord = pOrders[id] ?? { orders: 0, qty: 0, revenue: 0 };
      return {
        id,
        name: p?.name ?? 'Produit supprimé',
        slug: p?.slug ?? '',
        image: p?.images?.[0] ?? '',
        views,
        carts: pCarts[id] ?? 0,
        orders: ord.orders,
        revenue: ord.revenue,
        conversion: views ? round2((ord.orders / views) * 100) : 0,
      };
    })
    .sort((a, b) => b.views - a.views || b.orders - a.orders)
    .slice(0, 10);

  const pageNames: Record<string, string> = {};
  for (const p of products) pageNames[`/produit/${p.slug}`] = p.name;

  res.json({
    days,
    totals: totalsOf(curKeys),
    previous: totalsOf(prevKeys),
    series,
    previousSeries: prevKeys.map((k) => {
      const d = byDay.get(k)!;
      return { sessions: d.sessions ?? 0, visitors: d.visitors ?? 0, views: d.views ?? 0, orders: (ordersByDay.get(k) ?? []).length };
    }),
    countries: top(sumMaps(cur, 'countries'), 10),
    cities: top(sumMaps(cur, 'cities'), 8),
    pages: top(sumMaps(cur, 'pages'), 10).map((p) => ({ ...p, title: pageNames[p.name] ?? '' })),
    sources: top(sumMaps(cur, 'sources'), 8),
    campaigns: top(sumMaps(cur, 'campaigns'), 10),
    devices: top(sumMaps(cur, 'devices'), 3),
    products: productRows,
    tracking: series.some((s) => s.views > 0) || prevKeys.some((k) => (byDay.get(k)!.views ?? 0) > 0),
  });
});

/** Score SEO d'une fiche produit, sur 100, avec les points à corriger */
function productSeo(p: Product, dupNames: Set<string>) {
  const issues: { text: string; weight: number }[] = [];
  let score = 0;
  const name = p.name.trim();
  if (name.length >= 15 && name.length <= 70) score += 15;
  else if (name.length < 15) issues.push({ text: 'Nom trop court : visez 15 à 70 caractères (ex. « Mug personnalisé photo »)', weight: 15 });
  else issues.push({ text: 'Nom trop long : au-delà de 70 caractères, Google le coupe', weight: 15 });

  const desc = (p.description ?? '').replace(/<[^>]+>/g, '').trim();
  if (desc.length >= 300) score += 25;
  else if (desc.length >= 120) {
    score += 12;
    issues.push({ text: `Description courte (${desc.length} caractères) : visez 300 et plus`, weight: 13 });
  } else issues.push({ text: `Description trop courte (${desc.length} caractères) : visez 300 et plus`, weight: 25 });

  const short = (p.shortDescription ?? '').trim();
  if (short.length >= 50 && short.length <= 160) score += 15;
  else
    issues.push({
      text: short
        ? `Accroche de ${short.length} caractères : visez 50 à 160, c'est le texte affiché sous le titre dans Google`
        : 'Pas d’accroche : ajoutez 50 à 160 caractères, affichés sous le titre dans Google',
      weight: 15,
    });

  const imgs = p.images?.length ?? 0;
  if (imgs >= 3) score += 20;
  else if (imgs >= 1) {
    score += 12;
    issues.push({ text: `${imgs} photo${imgs > 1 ? 's' : ''} : ajoutez-en au moins 3`, weight: 8 });
  } else issues.push({ text: 'Aucune photo', weight: 20 });

  if (p.categoryId) score += 10;
  else issues.push({ text: 'Aucune catégorie', weight: 10 });

  if ((p.tags?.length ?? 0) >= 3) score += 5;
  else issues.push({ text: 'Moins de 3 mots-clés (tags)', weight: 5 });

  if (!dupNames.has(name.toLowerCase())) score += 10;
  else issues.push({ text: 'Même nom qu’un autre produit : Google risque de les confondre', weight: 10 });

  issues.sort((a, b) => b.weight - a.weight);
  return { score, issues: issues.map((i) => i.text) };
}

marketingRouter.get('/seo', async (_req, res) => {
  const [products, categories] = await Promise.all([store.list<Product>('products'), store.list<Category>('categories')]);
  const active = products.filter((p) => p.active);
  const counts = new Map<string, number>();
  for (const p of active) counts.set(p.name.trim().toLowerCase(), (counts.get(p.name.trim().toLowerCase()) ?? 0) + 1);
  const dup = new Set([...counts].filter(([, n]) => n > 1).map(([k]) => k));
  const catName = new Map(categories.map((c) => [c.id, c.name]));
  const rows = active
    .map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      kind: p.kind ?? 'print',
      image: p.images?.[0] ?? '',
      category: catName.get(p.categoryId) ?? '',
      ...productSeo(p, dup),
    }))
    .sort((a, b) => a.score - b.score);
  const cats = categories
    .filter((c) => c.active)
    .map((c) => {
      const issues: string[] = [];
      if ((c.description ?? '').trim().length < 80) issues.push('Description de moins de 80 caractères');
      if (!c.image) issues.push('Pas d’image');
      return { id: c.id, name: c.name, slug: c.slug, issues };
    });
  const site = siteUrl();
  res.json({
    site,
    average: rows.length ? Math.round(rows.reduce((s, r) => s + r.score, 0) / rows.length) : 0,
    products: rows,
    categories: cats,
    checks: {
      customDomain: !/\.web\.app|\.firebaseapp\.com|localhost/.test(site),
      searchConsole: Boolean(process.env.GSC_SITE),
    },
  });
});
