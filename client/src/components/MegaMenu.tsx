import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api, fileUrl } from '../lib/api';
import { useCategories } from '../lib/hooks';
import { formatPrice } from '../lib/format';
import { startingPrice } from '../lib/pricing';
import { gradientFor } from '../lib/visuals';
import { productKind, type Category, type Product, type ProductKind } from '../lib/types';
import ProductImage from './ProductImage';

/** Produits en ligne, chargés une seule fois pour les deux méga-menus */
let productsCache: Promise<Product[]> | null = null;
export function loadProducts() {
  productsCache ??= api.get<Product[]>('/products?sort=name').catch((e) => {
    productsCache = null;
    throw e;
  });
  return productsCache;
}

const MAX_PRODUCTS = 6;
/** Événement émis à l'ouverture d'un menu : les autres se ferment */
export const MEGA_OPEN_EVENT = 'mega:open';
const OPEN_EVENT = MEGA_OPEN_EVENT;
const desktop = () => window.matchMedia('(min-width: 1200px)').matches;

interface PromoLink {
  to: string;
  icon: string;
  title: string;
  text: string;
}
export interface MegaMenuConfig {
  id: string;
  label: string;
  /** produits affichés : boutique (prêts à vendre) ou impression (services) */
  kind: ProductKind;
  /** l'entrée est « active » quand l'adresse commence par l'un de ces chemins */
  activePaths: string[];
  allLink: { to: string; label: string };
  promo: { eyebrow: string; title: string; text: string; cta: string; to: string };
  links: PromoLink[];
}

function CategoryThumb({ c, size = 'sm' }: { c: Category; size?: 'sm' | 'md' }) {
  return (
    <span className={`mega-thumb mega-thumb-${size}`} style={c.image ? undefined : { background: gradientFor(c.slug) }}>
      {c.image ? <img src={fileUrl(c.image)} alt="" loading="lazy" /> : <i className={`bi bi-${c.icon ?? 'tag'}`} />}
    </span>
  );
}

/** Méga-menu : catégories à gauche, produits de la catégorie survolée au centre, encart à droite.
 *  Sous 1200 px, il devient une liste dépliable dans le menu mobile. */
export default function MegaMenu({ config, onNavigate }: { config: MegaMenuConfig; onNavigate: () => void }) {
  const { id, label, kind } = config;
  const categories = useCategories();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [products, setProducts] = useState<Product[] | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const isCurrent = config.activePaths.some((p) => pathname.startsWith(p));

  // Les produits décident quelles catégories vont dans quel menu : chargés dès l'affichage de l'en-tête
  useEffect(() => {
    let alive = true;
    loadProducts()
      .then((p) => alive && setProducts(p))
      .catch(() => alive && setProducts([]));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => setOpen(false), [pathname]);

  // Un seul méga-menu ouvert à la fois
  useEffect(() => {
    const onOther = (e: Event) => (e as CustomEvent<string>).detail !== id && setOpen(false);
    window.addEventListener(OPEN_EVENT, onOther);
    return () => window.removeEventListener(OPEN_EVENT, onOther);
  }, [id]);
  useEffect(() => {
    if (open) window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: id }));
  }, [open, id]);

  // Clic en dehors et touche Échap
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  /** Produits de ce menu, rangés par catégorie */
  const byCategory = useMemo(() => {
    const map = new Map<string, Product[]>();
    for (const p of products ?? []) {
      if (productKind(p) !== kind) continue;
      map.set(p.categoryId, [...(map.get(p.categoryId) ?? []), p]);
    }
    return map;
  }, [products, kind]);

  /** Boutique : catégories qui ont des produits boutique.
   *  Services : catégories qui ont des produits à imprimer, plus les catégories encore vides (nouveaux univers d'impression). */
  const menuCategories = useMemo(() => {
    if (!products) return [];
    const used = new Set(products.map((p) => p.categoryId));
    return categories.filter((c) => byCategory.has(c.id) || (kind === 'print' && !used.has(c.id)));
  }, [categories, products, byCategory, kind]);

  // par défaut : la première catégorie qui a des produits, pas une catégorie vide
  const active =
    menuCategories.find((c) => c.id === activeId) ?? menuCategories.find((c) => byCategory.has(c.id)) ?? menuCategories[0];
  const activeProducts = active ? byCategory.get(active.id) ?? [] : [];
  const shown = [...activeProducts].sort((a, b) => Number(b.featured) - Number(a.featured)).slice(0, MAX_PRODUCTS);

  // Survol (ordinateur uniquement), avec un petit délai pour ne pas ouvrir en passant
  const hover = (next: boolean) => {
    if (!desktop()) return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(next), next ? 90 : 200);
  };

  const go = () => {
    setOpen(false);
    onNavigate();
  };

  const onTriggerKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' && desktop()) {
      e.preventDefault();
      setOpen(true);
      window.setTimeout(() => rootRef.current?.querySelector<HTMLElement>('.mega-cat')?.focus(), 30);
    }
  };

  const panelId = `mega-panel-${id}`;

  return (
    <div
      ref={rootRef}
      className={`nav-item mega ${open ? 'is-open' : ''}`}
      onMouseEnter={() => hover(true)}
      onMouseLeave={() => hover(false)}
    >
      <button
        ref={triggerRef}
        type="button"
        className={`nav-link mega-trigger ${isCurrent ? 'active' : ''}`}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={onTriggerKey}
      >
        {label} <i className="bi bi-chevron-down mega-chevron" />
      </button>

      {/* --- Ordinateur --- */}
      <div id={panelId} className={`mega-panel mega-${kind} d-none d-xl-block`} hidden={!open}>
        <div className="container">
          <div className="mega-grid">
            <nav className="mega-cats" aria-label={`Catégories ${label}`}>
              <div className="mega-label">{kind === 'shop' ? 'Nos rayons' : 'Nos univers d’impression'}</div>
              <ul>
                {!products &&
                  Array.from({ length: 4 }, (_, i) => (
                    <li key={i}>
                      <span className="mega-cat is-loading" />
                    </li>
                  ))}
                {menuCategories.map((c) => {
                  const n = byCategory.get(c.id)?.length ?? 0;
                  return (
                    <li key={c.id}>
                      <Link
                        to={`/boutique/${c.slug}`}
                        className={`mega-cat ${active?.id === c.id ? 'is-active' : ''}`}
                        onMouseEnter={() => setActiveId(c.id)}
                        onFocus={() => setActiveId(c.id)}
                        onClick={go}
                      >
                        <CategoryThumb c={c} />
                        <span className="mega-cat-name">{c.name}</span>
                        {n > 0 && <span className="mega-cat-count">{n}</span>}
                        <i className="bi bi-chevron-right mega-cat-arrow" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <Link to={config.allLink.to} className="mega-all" onClick={go}>
                <i className="bi bi-grid-3x3-gap" /> {config.allLink.label}
              </Link>
            </nav>

            <section className="mega-products" aria-live="polite">
              {!products ? (
                <div className="mega-product-grid">
                  {Array.from({ length: 4 }, (_, i) => (
                    <div key={i} className="mega-product is-loading" />
                  ))}
                </div>
              ) : active ? (
                <>
                  <header className="mega-products-head">
                    <CategoryThumb c={active} size="md" />
                    <div className="mega-products-title">
                      <h3>{active.name}</h3>
                      {active.description && <p>{active.description}</p>}
                    </div>
                    <Link to={`/boutique/${active.slug}`} className="mega-see-all" onClick={go}>
                      Voir tout{activeProducts.length ? ` (${activeProducts.length})` : ''} <i className="bi bi-arrow-right" />
                    </Link>
                  </header>
                  {shown.length ? (
                    <div className="mega-product-grid">
                      {shown.map((p) => (
                        <Link key={p.id} to={`/produit/${p.slug}`} className="mega-product" onClick={go}>
                          <span className="mega-product-img">
                            <ProductImage src={p.images[0]} name={p.name} categoryId={p.categoryId} showName={false} />
                          </span>
                          <span className="mega-product-body">
                            <span className="mega-product-name">{p.name}</span>
                            <span className="mega-product-price">
                              dès <strong>{formatPrice(startingPrice(p))}</strong>
                              {p.compareAtPrice && p.compareAtPrice > p.basePrice && <s>{formatPrice(p.compareAtPrice)}</s>}
                            </span>
                          </span>
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <div className="mega-empty">
                      <i className="bi bi-hourglass-split" />
                      <span>Bientôt disponible.</span>
                      <Link to="/devis" onClick={go}>
                        Demander un devis
                      </Link>
                    </div>
                  )}
                </>
              ) : (
                <div className="mega-empty">
                  <i className="bi bi-box-seam" />
                  <span>Aucun produit pour le moment.</span>
                </div>
              )}
            </section>

            <aside className="mega-promo">
              <div className="mega-promo-card">
                <span className="mega-label">{config.promo.eyebrow}</span>
                <h4>{config.promo.title}</h4>
                <p>{config.promo.text}</p>
                <Link to={config.promo.to} className="mega-promo-btn" onClick={go}>
                  {config.promo.cta} <i className="bi bi-arrow-right" />
                </Link>
              </div>
              {config.links.map((l) => (
                <Link key={l.to} to={l.to} className="mega-promo-link" onClick={go}>
                  <i className={`bi bi-${l.icon}`} />
                  <span>
                    <strong>{l.title}</strong>
                    <small>{l.text}</small>
                  </span>
                </Link>
              ))}
            </aside>
          </div>
        </div>
      </div>

      {/* --- Mobile --- */}
      {open && (
        <div className="mega-mobile d-xl-none">
          <Link to={config.allLink.to} className="mega-mobile-link is-all" onClick={go}>
            <i className="bi bi-grid-3x3-gap" /> {config.allLink.label}
          </Link>
          {menuCategories.map((c) => (
            <Link key={c.id} to={`/boutique/${c.slug}`} className="mega-mobile-link" onClick={go}>
              <CategoryThumb c={c} />
              {c.name}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export const SHOP_MENU: MegaMenuConfig = {
  id: 'boutique',
  label: 'Boutique',
  kind: 'shop',
  activePaths: ['/boutique'],
  allLink: { to: '/boutique', label: 'Toute la boutique' },
  promo: {
    eyebrow: 'Prêts à offrir',
    title: 'Une idée cadeau ?',
    text: 'Produits déjà personnalisés, livrés partout au Maroc. Paiement à la livraison.',
    cta: 'Voir la boutique',
    to: '/boutique',
  },
  links: [],
};
