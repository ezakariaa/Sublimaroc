import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { fileUrl } from '../lib/api';
import { useCategories, useSubcategories } from '../lib/hooks';
import { gradientFor } from '../lib/visuals';
import { productKind, type Category, type Product, type Subcategory } from '../lib/types';
import { loadProducts } from './MegaMenu';

const desktop = () => window.matchMedia('(min-width: 1200px)').matches;

/** Badges affichés à côté d'un produit dans le menu */
function badgesFor(p: Product) {
  const out: { label: string; tone: 'top' | 'promo' | 'eco' }[] = [];
  if (p.featured) out.push({ label: 'Top vente', tone: 'top' });
  if (p.compareAtPrice && p.compareAtPrice > p.basePrice) out.push({ label: 'Promo', tone: 'promo' });
  if (p.tags?.some((t) => /^(eco|éco|ecologique|écologique|recycle|recyclé)$/i.test(t.trim()))) out.push({ label: 'Éco', tone: 'eco' });
  return out;
}

/** Retour à la ligne propre sur 2 lignes : « & » reste collé au mot d'avant, et on ne coupe pas « Roll-up » au trait d'union */
/** Catégorie « Impression 3D » : son panneau propose le devis 3D instantané */
const is3dCategory = (c: Category) => c.slug === 'impression-3d' || /impression\s*3\s*d/i.test(c.name);

const barLabel = (name: string) => name.replace(/\s+&\s+/g, '\u00a0& ').replace(/-/g, '\u2011');

interface Group {
  sub: Subcategory | null; // null : produits sans sous-catégorie
  products: Product[];
}

/** Barre des catégories sous l'en-tête. Au survol d'une catégorie (ordinateur), un panneau affiche
 *  ses sous-catégories en titres et leurs produits en dessous, avec l'image de la catégorie à droite.
 *  Sur mobile : simple bande de catégories qui défile horizontalement. */
interface Props {
  /** pinned : dans la page (page Services) ; floating : par-dessus la page (survol de « Services ») ; hidden */
  mode: 'pinned' | 'floating' | 'hidden';
  /** survol de la barre : la garde ouverte (true) ou la referme (false) */
  onHover: (on: boolean) => void;
}

export default function CategoryBar({ mode, onHover }: Props) {
  const allCategories = useCategories();
  const subcategories = useSubcategories();
  const { pathname } = useLocation();
  const categorySlug = /^\/boutique\/([^/?#]+)/.exec(pathname)?.[1];
  const [products, setProducts] = useState<Product[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    loadProducts()
      .then((p) => alive && setProducts(p))
      .catch(() => alive && setProducts([]));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => setOpenId(null), [pathname]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  useEffect(() => {
    if (!openId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpenId(null);
      onHover(false);
    };
    const onDown = (e: MouseEvent) => !rootRef.current?.contains(e.target as Node) && setOpenId(null);
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
    };
  }, [openId, onHover]);

  /** Catégories de services : celles qui ont des produits à imprimer, plus celles encore vides */
  const printProducts = useMemo(() => (products ?? []).filter((p) => productKind(p) === 'print'), [products]);
  const categories = useMemo(() => {
    if (!products) return [];
    const used = new Set(products.map((p) => p.categoryId));
    const print = new Set(printProducts.map((p) => p.categoryId));
    return allCategories
      .filter((c) => print.has(c.id) || !used.has(c.id))
      .sort((a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }));
  }, [allCategories, products, printProducts]);

  /** Groupes par catégorie : une entrée par sous-catégorie (dans l'ordre), puis « Autres produits » */
  const groupsByCategory = useMemo(() => {
    const map = new Map<string, Group[]>();
    for (const c of categories) {
      const subs = subcategories.filter((s) => s.categoryId === c.id);
      const own = printProducts.filter((p) => p.categoryId === c.id);
      const sorted = (list: Product[]) => [...list].sort((a, b) => Number(b.featured) - Number(a.featured) || a.name.localeCompare(b.name, 'fr'));
      const groups: Group[] = subs.map((s) => ({ sub: s, products: sorted(own.filter((p) => p.subcategoryId === s.id)) }));
      const rest = own.filter((p) => !subs.some((s) => s.id === p.subcategoryId));
      if (rest.length) groups.push({ sub: null, products: sorted(rest) });
      map.set(c.id, groups);
    }
    return map;
  }, [categories, subcategories, printProducts]);

  const schedule = (id: string | null, delay: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpenId(id), delay);
  };
  // Déjà ouvert : on passe d'une catégorie à l'autre sans attendre
  const enter = (id: string) => desktop() && schedule(id, openId ? 40 : 140);
  const leave = () => desktop() && schedule(null, 220);

  const open = categories.find((c) => c.id === openId) ?? null;

  // Trop de catégories pour une seule ligne : la barre défile (flèches ‹ › et molette), sans écraser les noms
  const listRef = useRef<HTMLElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  const visible = mode !== 'hidden' && categories.length > 0;
  useEffect(() => {
    const el = listRef.current;
    if (!visible || !el) return;
    const update = () =>
      setEdges({ left: el.scrollLeft > 2, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 2 });
    const onWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    el.addEventListener('scroll', update, { passive: true });
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      ro.disconnect();
      el.removeEventListener('scroll', update);
      el.removeEventListener('wheel', onWheel);
    };
  }, [visible, categories.length]);
  const scrollBy = (dir: -1 | 1) => {
    const el = listRef.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.7, behavior: 'smooth' });
  };

  if (!visible) return null;

  return (
    <div
      ref={rootRef}
      className={`catbar ${mode === 'floating' ? 'is-floating' : ''}`}
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => {
        leave();
        onHover(false);
      }}
    >
      <div className="container">
        <div className={`catbar-scroller ${edges.left ? 'has-left' : ''} ${edges.right ? 'has-right' : ''}`}>
          {edges.left && (
            <button type="button" className="catbar-arrow is-left" onClick={() => scrollBy(-1)} aria-label="Catégories précédentes" tabIndex={-1}>
              <i className="bi bi-chevron-left" />
            </button>
          )}
        <nav ref={listRef} className={`catbar-list ${categories.length > 10 ? 'is-dense' : ''}`} aria-label="Catégories">
          {categories.map((c) => (
            <Link
              key={c.id}
              to={`/boutique/${c.slug}`}
              className={`catbar-item ${openId === c.id ? 'is-open' : ''} ${categorySlug === c.slug ? 'is-current' : ''}`}
              onMouseEnter={() => enter(c.id)}
              onFocus={() => desktop() && setOpenId(c.id)}
              aria-expanded={desktop() ? openId === c.id : undefined}
            >
              <span className="catbar-icon" aria-hidden="true">
                <i className={`bi bi-${c.icon ?? 'tag'}`} />
              </span>
              <span className="catbar-label">{barLabel(c.name)}</span>
            </Link>
          ))}
        </nav>
          {edges.right && (
            <button type="button" className="catbar-arrow is-right" onClick={() => scrollBy(1)} aria-label="Catégories suivantes" tabIndex={-1}>
              <i className="bi bi-chevron-right" />
            </button>
          )}
        </div>
      </div>

      {open && (
        <div className="catbar-panel d-none d-xl-block" onMouseEnter={() => window.clearTimeout(timer.current)}>
          <div className="container">
            <CategoryPanel category={open} groups={groupsByCategory.get(open.id) ?? []} loading={!products} onGo={() => setOpenId(null)} />
          </div>
        </div>
      )}
    </div>
  );
}

function CategoryPanel({ category, groups, loading, onGo }: { category: Category; groups: Group[]; loading: boolean; onGo: () => void }) {
  const is3d = is3dCategory(category);
  // devis lié à la catégorie affichée : calcul instantané pour la 3D, formulaire pré-rempli pour les autres
  const quoteTo = is3d ? '/impression-3d' : `/devis?categorie=${category.slug}`;
  const onlyOthers = groups.length === 1 && !groups[0].sub;

  return (
    <div className="catbar-grid">
      <div className="catbar-groups">
        {loading ? (
          <div className="catbar-loading">
            {Array.from({ length: 6 }, (_, i) => (
              <span key={i} />
            ))}
          </div>
        ) : !groups.length ? (
          <div className="catbar-empty">
            <i className="bi bi-hourglass-split" />
            <div>
              <strong>Bientôt disponible</strong>
              <span>Les produits « {category.name} » arrivent. En attendant, nous imprimons sur demande.</span>
            </div>
          </div>
        ) : (
          <div className="catbar-columns">
            {groups.map((g) => (
              <section key={g.sub?.id ?? 'others'} className="catbar-group">
                <h3>
                  {g.sub ? (
                    <Link to={`/boutique/${category.slug}?sous=${g.sub.slug}`} onClick={onGo}>
                      {g.sub.name}
                    </Link>
                  ) : (
                    <Link to={`/boutique/${category.slug}`} onClick={onGo}>
                      {onlyOthers ? category.name : 'Autres produits'}
                    </Link>
                  )}
                </h3>
                {g.products.length ? (
                  <ul>
                    {g.products.map((p) => (
                      <li key={p.id}>
                        <Link to={`/produit/${p.slug}`} onClick={onGo}>
                          {p.name}
                        </Link>
                        {badgesFor(p).length > 0 && (
                          <span className="catbar-badges">
                            {badgesFor(p).map((b) => (
                              <span key={b.tone} className={`catbar-badge is-${b.tone}`}>
                                {b.label}
                              </span>
                            ))}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="catbar-soon">Bientôt disponible</p>
                )}
              </section>
            ))}
          </div>
        )}
      </div>

      <aside className="catbar-aside">
        <Link to={`/boutique/${category.slug}`} className="catbar-visual" onClick={onGo} style={category.image ? undefined : { background: gradientFor(category.slug) }}>
          {category.image ? <img src={fileUrl(category.image)} alt="" /> : <i className={`bi bi-${category.icon ?? 'tag'}`} />}
        </Link>
        <strong className="catbar-aside-title">{category.name}</strong>
        {category.description && <p>{category.description}</p>}
        <Link to={quoteTo} className="catbar-cta" onClick={onGo}>
          <i className={`bi bi-${is3d ? 'upload' : 'file-earmark-text'}`} />
          <span>
            <strong>{is3d ? 'Demander un devis 3D' : 'Demander un devis'}</strong>
            <small>{is3d ? 'Votre fichier STL, prix immédiat' : 'Réponse sous 24 h'}</small>
          </span>
        </Link>
      </aside>
    </div>
  );
}
