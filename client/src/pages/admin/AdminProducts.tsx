import { useEffect, useMemo, useState } from 'react';
import { Alert, Spinner } from 'react-bootstrap';
import { Link, useSearchParams } from 'react-router-dom';
import ProductImage from '../../components/ProductImage';
import { api } from '../../lib/api';
import { formatPrice } from '../../lib/format';
import { useCategories, useFetch } from '../../lib/hooks';
import { productKind, type Product, type ProductKind, type Subcategory } from '../../lib/types';
import ProductFormModal from './ProductFormModal';
import ProductPreviewModal from './ProductPreviewModal';

type Filter = 'all' | 'online' | 'hidden';

const PAGES: Record<ProductKind, { title: string; eyebrow: string; icon: string; text: string; add: string; other: { to: string; label: string } }> = {
  shop: {
    title: 'Produits boutique',
    eyebrow: 'Prêts à vendre',
    icon: 'bi-bag-check',
    text: 'Articles déjà fabriqués ou déjà personnalisés, vendus tels quels en boutique.',
    add: 'Nouveau produit boutique',
    other: { to: '/admin/produits/impression', label: 'Produits à imprimer' },
  },
  print: {
    title: 'Produits à imprimer',
    eyebrow: 'Impression à la demande',
    icon: 'bi-printer',
    text: 'Supports proposés à l’impression : le client choisit ses options et envoie son texte ou son visuel.',
    add: 'Nouveau produit à imprimer',
    other: { to: '/admin/produits/boutique', label: 'Produits boutique' },
  },
};

const GROUP_TONES = ['orange', 'magenta', 'cyan', 'violet', 'green', 'amber'];

/** Liste des produits d'un type (boutique ou à imprimer) */
export default function AdminProducts({ kind }: { kind: ProductKind }) {
  const page = PAGES[kind];
  const { data, loading, error, reload } = useFetch<Product[]>('/products?all=1&sort=name');
  const categories = useCategories();
  const [editing, setEditing] = useState<Product | 'new' | null>(null);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [cat, setCat] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [previewing, setPreviewing] = useState<Product | null>(null);
  // lien direct depuis la page SEO : /admin/produits/…?modifier=<id>
  const [params, setParams] = useSearchParams();
  const editId = params.get('modifier');
  useEffect(() => {
    if (!editId || !data) return;
    const p = data.find((x) => x.id === editId);
    if (p) setEditing(p);
    setParams({}, { replace: true });
  }, [editId, data, setParams]);

  const { data: subcategories } = useFetch<Subcategory[]>('/subcategories?all=1');
  const subName = (id?: string) => (id ? subcategories?.find((s) => s.id === id)?.name : undefined);

  const all = useMemo(() => (data ?? []).filter((p) => productKind(p) === kind), [data, kind]);
  const otherCount = (data ?? []).length - all.length;

  const counts = {
    all: all.length,
    online: all.filter((p) => p.active).length,
    hidden: all.filter((p) => !p.active).length,
    featured: all.filter((p) => p.featured).length,
  };

  const term = q.trim().toLowerCase();
  const rows = all.filter(
    (p) =>
      (filter === 'all' || (filter === 'online' ? p.active : !p.active)) &&
      (!cat || p.categoryId === cat) &&
      (!term || p.name.toLowerCase().includes(term) || (p.tags ?? []).some((t) => t.toLowerCase().includes(term))),
  );
  const usedCategories = categories.filter((c) => all.some((p) => p.categoryId === c.id));

  /** Produits regroupés par catégorie (ordre alphabétique), « Sans catégorie » à la fin */
  const groups = (() => {
    const map = new Map<string, Product[]>();
    for (const p of rows) map.set(p.categoryId, [...(map.get(p.categoryId) ?? []), p]);
    return [...map.entries()]
      .map(([id, list]) => ({ id, category: categories.find((c) => c.id === id), rows: list }))
      .sort((a, b) => {
        if (!a.category !== !b.category) return a.category ? -1 : 1;
        return (a.category?.name ?? '').localeCompare(b.category?.name ?? '', 'fr', { sensitivity: 'base' });
      });
  })();
  const allCollapsed = groups.length > 0 && groups.every((g) => collapsed.has(g.id));
  const toggleGroup = (id: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const update = async (p: Product, patch: Partial<Product>, message: string) => {
    setActionError(null);
    setBusyId(p.id);
    try {
      const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = p;
      await api.put(`/products/${p.id}`, { ...rest, kind: productKind(p), ...patch });
      setNotice(message);
      reload();
    } catch (e) {
      setActionError((e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (p: Product) => {
    if (!confirm(`Supprimer définitivement « ${p.name} » ?`)) return;
    setBusyId(p.id);
    try {
      await api.del(`/products/${p.id}`);
      setNotice(`« ${p.name} » supprimé.`);
      reload();
    } catch (e) {
      setActionError((e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const FILTERS: { key: Filter; label: string; icon: string }[] = [
    { key: 'all', label: 'Tous', icon: 'bi-grid' },
    { key: 'online', label: 'En ligne', icon: 'bi-eye' },
    { key: 'hidden', label: 'Masqués', icon: 'bi-eye-slash' },
  ];

  return (
    <div className="opt-page">
      <header className="opt-head">
        <div>
          <span className={`opt-eyebrow kind-eyebrow-${kind}`}>
            <i className={`bi ${page.icon}`} /> {page.eyebrow}
          </span>
          <h1>{page.title}</h1>
          <p>{page.text}</p>
        </div>
        <div className="opt-head-actions">
          <Link to={page.other.to} className="espace-btn espace-btn-ghost">
            <i className="bi bi-arrow-left-right" />
            {page.other.label}
            {data && <span className="opt-filter-count">{otherCount}</span>}
          </Link>
          <button type="button" className="espace-btn espace-btn-primary" onClick={() => setEditing('new')}>
            <i className="bi bi-plus-lg" />
            {page.add}
          </button>
        </div>
      </header>

      <div className="opt-summary">
        {[
          { tone: 'magenta', icon: page.icon, value: counts.all, label: 'Produits' },
          { tone: 'blue', icon: 'bi-eye', value: counts.online, label: 'En ligne' },
          { tone: 'slate', icon: 'bi-eye-slash', value: counts.hidden, label: 'Masqués' },
          { tone: 'amber', icon: 'bi-star', value: counts.featured, label: 'Mis en avant' },
        ].map((t) => (
          <div key={t.label} className={`opt-tile tone-${t.tone}`}>
            <span className="opt-tile-icon">
              <i className={`bi ${t.icon}`} />
            </span>
            <div>
              <div className="opt-tile-value">{loading ? '…' : t.value}</div>
              <div className="opt-tile-label">{t.label}</div>
            </div>
          </div>
        ))}
      </div>

      {(error || actionError) && (
        <Alert variant="danger" dismissible onClose={() => setActionError(null)}>
          {error ?? actionError}
        </Alert>
      )}
      {notice && (
        <Alert variant="success" dismissible onClose={() => setNotice(null)}>
          <i className="bi bi-check-circle me-2" />
          {notice}
        </Alert>
      )}

      <section className="opt-panel">
        <div className="opt-toolbar">
          <div className="d-flex gap-2 flex-wrap flex-grow-1">
            <div className="opt-search">
              <i className="bi bi-search" />
              <input type="search" placeholder="Rechercher un produit…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher un produit" />
            </div>
            <select className="opt-select" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Filtrer par catégorie">
              <option value="">Toutes les catégories</option>
              {usedCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          {groups.length > 1 && (
            <button type="button" className="prod-collapse-all" onClick={() => setCollapsed(allCollapsed ? new Set() : new Set(groups.map((g) => g.id)))}>
              <i className={`bi ${allCollapsed ? 'bi-arrows-expand' : 'bi-arrows-collapse'}`} />
              {allCollapsed ? 'Tout déplier' : 'Tout replier'}
            </button>
          )}
          <div className="opt-filters" role="group" aria-label="Filtrer par statut">
            {FILTERS.map((f) => (
              <button key={f.key} type="button" className={filter === f.key ? 'active' : ''} onClick={() => setFilter(f.key)} aria-pressed={filter === f.key}>
                <i className={`bi ${f.icon}`} />
                {f.label}
                <span className="opt-filter-count">{counts[f.key]}</span>
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="opt-empty">
            <Spinner />
          </div>
        ) : !all.length ? (
          <div className="opt-empty">
            <span className="opt-empty-icon">
              <i className={`bi ${page.icon}`} />
            </span>
            <h2>Aucun {kind === 'shop' ? 'produit boutique' : 'produit à imprimer'} pour l’instant</h2>
            <p>{page.text}</p>
            <button type="button" className="espace-btn espace-btn-primary" onClick={() => setEditing('new')}>
              <i className="bi bi-plus-lg" /> {page.add}
            </button>
          </div>
        ) : !rows.length ? (
          <div className="opt-empty">
            <span className="opt-empty-icon">
              <i className="bi bi-search" />
            </span>
            <h2>Aucun résultat</h2>
            <p>Aucun produit ne correspond à ces filtres.</p>
          </div>
        ) : (
          <div className="prod-groups">
            {groups.map((g, gi) => {
              const isOpen = !collapsed.has(g.id);
              const n = g.rows.length;
              return (
                <section key={g.id} className={`prod-group tone-${GROUP_TONES[gi % GROUP_TONES.length]} ${isOpen ? '' : 'is-collapsed'}`}>
                  <button type="button" className="prod-group-tab" onClick={() => toggleGroup(g.id)} aria-expanded={isOpen}>
                    <span className="prod-group-icon">
                      <i className={`bi bi-${g.category?.icon ?? 'folder2'}`} />
                    </span>
                    <span className="prod-group-name">{g.category?.name ?? 'Sans catégorie'}</span>
                    <span className="prod-group-count">
                      {n} produit{n > 1 ? 's' : ''}
                    </span>
                    <i className="bi bi-chevron-down prod-group-chevron" />
                  </button>
                  {isOpen && (
          <div className="prod-group-card">
          <table className="opt-table prod-table is-grouped">
            <colgroup>
              <col className="col-product" />
              <col className="col-price" />
              <col className="col-feats" />
              <col className="col-status" />
              <col className="col-actions" />
            </colgroup>
            <thead className="visually-hidden">
              <tr>
                <th>Produit</th>
                <th>Prix</th>
                <th>{kind === 'print' ? 'Impression' : 'Détails'}</th>
                <th>Statut</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {g.rows.map((p) => {
                const busy = busyId === p.id;
                return (
                  <tr key={p.id} className={p.active ? '' : 'is-hidden'}>
                    <td data-label="Produit">
                      <div className="opt-name">
                        <div className="prod-thumb">
                          <ProductImage src={p.images[0]} name={p.name} categoryId={p.categoryId} showName={false} />
                        </div>
                        <div className="min-w-0">
                          <button type="button" className="opt-name-link" onClick={() => setEditing(p)}>
                            {p.name}
                            {p.featured && <i className="bi bi-star-fill prod-star" title="Mis en avant sur l’accueil" />}
                          </button>
                          <div className="prod-meta">
                            {subName(p.subcategoryId) && (
                              <span className="prod-cat">
                                <i className="bi bi-diagram-2" /> {subName(p.subcategoryId)}
                              </span>
                            )}
                            <Link to={`/produit/${p.slug}`} className="prod-slug" target="_blank" rel="noreferrer" title={`/produit/${p.slug}`}>
                              <i className="bi bi-box-arrow-up-right" /> Voir
                            </Link>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td data-label="Prix" className="prod-price">
                      <strong>{formatPrice(p.basePrice)}</strong>
                      {p.compareAtPrice ? <s>{formatPrice(p.compareAtPrice)}</s> : null}
                      {p.quantityTiers.length > 0 && <small>dès {formatPrice(Math.min(...p.quantityTiers.map((t) => t.price)))}</small>}
                    </td>
                    <td data-label={kind === 'print' ? 'Impression' : 'Détails'}>
                      <div className="prod-feats">
                        <span
                          className={`prod-feat ${p.options.length ? 'is-on' : ''}`}
                          title={p.options.length ? `Options : ${p.options.map((o) => o.name).join(', ')}` : 'Aucune option'}
                        >
                          <i className="bi bi-sliders" /> {p.options.length}
                        </span>
                        <span className={`prod-feat ${p.personalization.text ? 'is-on' : ''}`} title={p.personalization.text ? 'Texte du client demandé' : 'Pas de texte'}>
                          <i className="bi bi-type" />
                        </span>
                        <span className={`prod-feat ${p.personalization.image ? 'is-on' : ''}`} title={p.personalization.image ? 'Visuel du client demandé' : 'Pas de visuel'}>
                          <i className="bi bi-image" />
                        </span>
                        {p.minQty > 1 && (
                          <span className="prod-feat is-on is-qty" title={`Quantité minimale : ${p.minQty}`}>
                            min. {p.minQty}
                          </span>
                        )}
                      </div>
                    </td>
                    <td data-label="Statut">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={p.active}
                        aria-label={`En ligne : ${p.name}`}
                        className={`cat-status ${p.active ? 'is-on' : ''}`}
                        onClick={() => update(p, { active: !p.active }, `« ${p.name} » est maintenant ${p.active ? 'masqué' : 'en ligne'}.`)}
                        disabled={busy}
                      >
                        <span className="cat-switch" />
                        {p.active ? 'En ligne' : 'Masqué'}
                      </button>
                    </td>
                    <td className="opt-actions">
                      <button
                        type="button"
                        className="opt-action"
                        onClick={() =>
                          update(
                            p,
                            { kind: kind === 'shop' ? 'print' : 'shop' },
                            `« ${p.name} » déplacé vers ${kind === 'shop' ? 'Produits à imprimer' : 'Produits boutique'}.`,
                          )
                        }
                        disabled={busy}
                        aria-label={`Déplacer ${p.name} vers ${page.other.label}`}
                        title={`Déplacer vers ${page.other.label}`}
                      >
                        <i className="bi bi-arrow-left-right" />
                      </button>
                      <button type="button" className="opt-action" onClick={() => setPreviewing(p)} aria-label={`Aperçu de ${p.name}`} title="Aperçu">
                        <i className="bi bi-eye" />
                      </button>
                      <button type="button" className="opt-action" onClick={() => setEditing(p)} aria-label={`Modifier ${p.name}`} title="Modifier">
                        <i className="bi bi-pencil" />
                      </button>
                      <button type="button" className="opt-action is-danger" onClick={() => remove(p)} disabled={busy} aria-label={`Supprimer ${p.name}`} title="Supprimer">
                        <i className="bi bi-trash3" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
                  )}
                </section>
              );
            })}
          </div>
        )}

        {!loading && rows.length > 0 && (
          <div className="opt-footer">
            {rows.length} produit{rows.length > 1 ? 's' : ''}
            {rows.length !== all.length && ` sur ${all.length}`}
            <span className="opt-footer-hint">
              <i className="bi bi-arrow-left-right" /> Pour changer un produit de liste : bouton « Déplacer » ou type dans sa fiche.
            </span>
          </div>
        )}
      </section>

      {previewing && (
        <ProductPreviewModal
          product={previewing}
          category={categories.find((c) => c.id === previewing.categoryId)}
          subcategory={subName(previewing.subcategoryId)}
          onClose={() => setPreviewing(null)}
          onEdit={() => {
            setEditing(previewing);
            setPreviewing(null);
          }}
        />
      )}
      {editing && (
        <ProductFormModal
          product={editing === 'new' ? null : editing}
          categories={categories}
          defaultKind={kind}
          onClose={() => setEditing(null)}
          onSaved={() => {
            const name = editing === 'new' ? null : editing.name;
            setEditing(null);
            setNotice(name ? `« ${name} » mis à jour.` : 'Produit ajouté.');
            reload();
          }}
        />
      )}
    </div>
  );
}
