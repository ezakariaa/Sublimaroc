// Génère dist/sitemap.xml et dist/robots.txt après la compilation, à partir du catalogue en ligne.
// Sans API joignable (mode démo), seules les pages fixes sont listées.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const env = {};
for (const f of ['.env', '.env.production']) {
  const p = resolve(root, f);
  if (!existsSync(p)) continue;
  for (const line of readFileSync(p, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m) env[m[1]] = m[2];
  }
}
const api = (process.env.VITE_API_URL ?? env.VITE_API_URL ?? '').replace(/\/$/, '');
const site = (process.env.VITE_SITE_URL ?? env.VITE_SITE_URL ?? 'https://sublimaroc-927c4.web.app').replace(/\/$/, '');
const today = new Date().toISOString().slice(0, 10);

const urls = [
  { loc: '/', priority: '1.0', changefreq: 'daily' },
  { loc: '/services', priority: '0.9', changefreq: 'weekly' },
  { loc: '/boutique', priority: '0.9', changefreq: 'daily' },
  { loc: '/impression-3d', priority: '0.8', changefreq: 'monthly' },
  { loc: '/devis', priority: '0.7', changefreq: 'monthly' },
  { loc: '/contact', priority: '0.5', changefreq: 'yearly' },
];

async function getJson(path) {
  const r = await fetch(api + path, { signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`${path} : HTTP ${r.status}`);
  return r.json();
}

if (api) {
  try {
    const [cats, prods] = await Promise.all([getJson('/api/categories'), getJson('/api/products?limit=1000')]);
    for (const c of cats) if (c.active !== false) urls.push({ loc: `/boutique/${c.slug}`, priority: '0.7', changefreq: 'weekly' });
    for (const p of Array.isArray(prods) ? prods : prods.items ?? [])
      if (p.active !== false)
        urls.push({ loc: `/produit/${p.slug}`, priority: '0.8', changefreq: 'weekly', lastmod: (p.updatedAt || '').slice(0, 10) });
  } catch (e) {
    console.warn('Plan du site : catalogue injoignable, pages fixes seulement —', e.message);
  }
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const xml =
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  urls
    .map(
      (u) =>
        `  <url><loc>${esc(site + u.loc)}</loc><lastmod>${u.lastmod || today}</lastmod><changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`,
    )
    .join('\n') +
  '\n</urlset>\n';

const robots = `User-agent: *
Allow: /
Disallow: /admin
Disallow: /espace
Disallow: /panier
Disallow: /commande
Disallow: /connexion
Disallow: /favoris

Sitemap: ${site}/sitemap.xml
`;

writeFileSync(resolve(root, 'dist/sitemap.xml'), xml);
writeFileSync(resolve(root, 'dist/robots.txt'), robots);
console.log(`Plan du site : ${urls.length} adresses → dist/sitemap.xml`);
