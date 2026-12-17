import { useMemo, useState } from 'react';
import { Alert, Modal, Spinner } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { api, fileUrl } from '../../lib/api';
import { CATEGORY_PRESETS, categoryKey } from '../../lib/categoryPresets';
import { invalidateCategories, useFetch } from '../../lib/hooks';
import type { Category, Product, Subcategory } from '../../lib/types';
import { gradientFor } from '../../lib/visuals';
import CategoryFormModal from './CategoryFormModal';
import SubcategoriesModal from './SubcategoriesModal';

type Filter = 'all' | 'visible' | 'hidden';

/** Catégories de produits : tableau + ajout / modification en fenêtre modale */
export default function AdminCategories() {
  const { data, loading, error: loadError, reload } = useFetch<Category[]>('/categories?all=1');
  const { data: products } = useFetch<Product[]>('/products?all=1');
  const { data: subs, reload: reloadSubs } = useFetch<Subcategory[]>('/subcategories?all=1');
  const [subsFor, setSubsFor] = useState<Category | null>(null);
  // undefined : fenêtre fermée ; null : nouvelle catégorie
  const [editing, setEditing] = useState<Category | null | undefined>(undefined);
  const [showPresets, setShowPresets] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const all = useMemo(() => [...(data ?? [])].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'fr')), [data]);

  const productCount = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of products ?? []) m.set(p.categoryId, (m.get(p.categoryId) ?? 0) + 1);
    return m;
  }, [products]);

  const subCount = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of subs ?? []) m.set(s.categoryId, (m.get(s.categoryId) ?? 0) + 1);
    return m;
  }, [subs]);

  const counts = {
    all: all.length,
    visible: all.filter((c) => c.active).length,
    hidden: all.filter((c) => !c.active).length,
    products: products?.length ?? 0,
  };

  const term = q.trim().toLowerCase();
  const rows = all.filter(
    (c) =>
      (filter === 'all' || (filter === 'visible' ? c.active : !c.active)) &&
      (!term || c.name.toLowerCase().includes(term) || (c.description ?? '').toLowerCase().includes(term)),
  );
  const nextOrder = all.length ? Math.max(...all.map((c) => c.order)) + 1 : 1;

  const done = (msg: string) => {
    setError(null);
    setNotice(msg);
    invalidateCategories();
    reload();
  };

  const save = (c: Category, patch: Partial<Category>) => {
    const { id, ...rest } = c;
    return api.put(`/categories/${id}`, { ...rest, ...patch });
  };

  const toggle = async (c: Category) => {
    setBusyId(c.id);
    try {
      await save(c, { active: !c.active });
      done(`« ${c.name} » est maintenant ${c.active ? 'masquée' : 'visible'}.`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  /** Échange la position avec la catégorie voisine (et renumérote proprement) */
  const move = async (c: Category, dir: -1 | 1) => {
    const list = [...all];
    const i = list.findIndex((x) => x.id === c.id);
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    setBusyId(c.id);
    try {
      const changed = list.map((x, k) => ({ x, order: k + 1 })).filter(({ x, order }) => x.order !== order);
      await Promise.all(changed.map(({ x, order }) => save(x, { order })));
      setNotice(null);
      invalidateCategories();
      reload();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (c: Category) => {
    if (!confirm(`Supprimer la catégorie « ${c.name} » ?`)) return;
    setBusyId(c.id);
    try {
      await api.del(`/categories/${c.id}`);
      done(`Catégorie « ${c.name} » supprimée.`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const FILTERS: { key: Filter; label: string; icon: string }[] = [
    { key: 'all', label: 'Toutes', icon: 'bi-grid' },
    { key: 'visible', label: 'Visibles', icon: 'bi-eye' },
    { key: 'hidden', label: 'Masquées', icon: 'bi-eye-slash' },
  ];

  return (
    <div className="opt-page">
      <header className="opt-head">
        <div>
          <span className="opt-eyebrow">
            <i className="bi bi-tags" /> Catalogue
          </span>
          <h1>Catégories</h1>
          <p>Les univers de votre boutique : ils organisent le menu, l’accueil et la page Boutique.</p>
        </div>
        <div className="opt-head-actions">
          <button type="button" className="espace-btn espace-btn-ghost" onClick={() => setShowPresets(true)} disabled={loading}>
            <i className="bi bi-stars" />
            Catégories proposées
          </button>
          <button type="button" className="espace-btn espace-btn-primary" onClick={() => setEditing(null)}>
            <i className="bi bi-plus-lg" />
            Ajouter une catégorie
          </button>
        </div>
      </header>

      <div className="opt-summary">
        {[
          { tone: 'magenta', icon: 'bi-tags', value: counts.all, label: 'Catégories' },
          { tone: 'blue', icon: 'bi-eye', value: counts.visible, label: 'Visibles en boutique' },
          { tone: 'slate', icon: 'bi-eye-slash', value: counts.hidden, label: 'Masquées' },
          { tone: 'amber', icon: 'bi-box-seam', value: counts.products, label: 'Produits classés' },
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

      {(error || loadError) && (
        <Alert variant="danger" dismissible onClose={() => setError(null)}>
          {error ?? loadError}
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
          <div className="opt-search">
            <i className="bi bi-search" />
            <input type="search" placeholder="Rechercher une catégorie…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher une catégorie" />
          </div>
          <div className="opt-filters" role="group" aria-label="Filtrer par visibilité">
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
              <i className="bi bi-tags" />
            </span>
            <h2>Aucune catégorie pour l’instant</h2>
            <p>Ajoutez vos univers un par un, ou partez des catégories proposées pour une imprimerie.</p>
            <div className="d-flex gap-2 justify-content-center flex-wrap">
              <button type="button" className="espace-btn espace-btn-ghost" onClick={() => setShowPresets(true)}>
                <i className="bi bi-stars" /> Catégories proposées
              </button>
              <button type="button" className="espace-btn espace-btn-primary" onClick={() => setEditing(null)}>
                <i className="bi bi-plus-lg" /> Ajouter une catégorie
              </button>
            </div>
          </div>
        ) : !rows.length ? (
          <div className="opt-empty">
            <span className="opt-empty-icon">
              <i className="bi bi-search" />
            </span>
            <h2>Aucun résultat</h2>
            <p>Aucune catégorie ne correspond à votre recherche.</p>
          </div>
        ) : (
          <table className="opt-table cat-table">
            <thead>
              <tr>
                <th>Position</th>
                <th>Catégorie</th>
                <th>Description</th>
                <th>Produits</th>
                <th>Sous-catégories</th>
                <th>Statut</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => {
                const n = productCount.get(c.id) ?? 0;
                const idx = all.findIndex((x) => x.id === c.id);
                const busy = busyId === c.id;
                return (
                  <tr key={c.id} className={c.active ? '' : 'is-hidden'}>
                    <td data-label="Position" className="cat-pos">
                      <span className="cat-pos-num">{c.order}</span>
                      <span className="cat-pos-arrows">
                        <button type="button" onClick={() => move(c, -1)} disabled={busy || idx === 0 || Boolean(term) || filter !== 'all'} aria-label={`Monter ${c.name}`} title="Monter">
                          <i className="bi bi-chevron-up" />
                        </button>
                        <button
                          type="button"
                          onClick={() => move(c, 1)}
                          disabled={busy || idx === all.length - 1 || Boolean(term) || filter !== 'all'}
                          aria-label={`Descendre ${c.name}`}
                          title="Descendre"
                        >
                          <i className="bi bi-chevron-down" />
                        </button>
                      </span>
                    </td>
                    <td data-label="Catégorie">
                      <div className="opt-name">
                        <span className="cat-tile-icon" style={{ background: gradientFor(c.slug) }}>
                          {c.image ? <img src={fileUrl(c.image)} alt="" loading="lazy" /> : <i className={`bi bi-${c.icon ?? 'tag'}`} />}
                        </span>
                        <div className="min-w-0">
                          <button type="button" className="opt-name-link" onClick={() => setEditing(c)}>
                            {c.name}
                          </button>
                          <Link to={`/boutique/${c.slug}`} className="cat-slug-link" target="_blank" rel="noreferrer">
                            /boutique/{c.slug} <i className="bi bi-box-arrow-up-right" />
                          </Link>
                        </div>
                      </div>
                    </td>
                    <td data-label="Description" className="cat-desc">
                      {c.description || <span className="text-muted fst-italic">Sans description</span>}
                    </td>
                    <td data-label="Produits">
                      {n ? (
                        <Link to={`/boutique/${c.slug}`} className="opt-usage" target="_blank" rel="noreferrer">
                          <i className="bi bi-box-seam" /> {n} produit{n > 1 ? 's' : ''}
                        </Link>
                      ) : (
                        <span className="opt-usage is-none">Aucun produit</span>
                      )}
                    </td>
                    <td data-label="Sous-catégories">
                      <button type="button" className={`sub-pill ${subCount.get(c.id) ? '' : 'is-empty'}`} onClick={() => setSubsFor(c)}>
                        {subCount.get(c.id) ? (
                          <>
                            <i className="bi bi-diagram-3" /> {subCount.get(c.id)} sous-catégorie{(subCount.get(c.id) ?? 0) > 1 ? 's' : ''}
                          </>
                        ) : (
                          <>
                            <i className="bi bi-plus-lg" /> Ajouter
                          </>
                        )}
                      </button>
                    </td>
                    <td data-label="Statut">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={c.active}
                        aria-label={`Visibilité de ${c.name}`}
                        className={`cat-status ${c.active ? 'is-on' : ''}`}
                        onClick={() => toggle(c)}
                        disabled={busy}
                      >
                        <span className="cat-switch" />
                        {c.active ? 'Visible' : 'Masquée'}
                      </button>
                    </td>
                    <td className="opt-actions">
                      <button type="button" className="opt-action" onClick={() => setEditing(c)} aria-label={`Modifier ${c.name}`} title="Modifier">
                        <i className="bi bi-pencil" />
                      </button>
                      <button
                        type="button"
                        className="opt-action is-danger"
                        onClick={() => remove(c)}
                        disabled={busy || n > 0}
                        aria-label={`Supprimer ${c.name}`}
                        title={n > 0 ? `Impossible : ${n} produit(s) dans cette catégorie` : 'Supprimer'}
                      >
                        <i className="bi bi-trash3" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {!loading && rows.length > 0 && (
          <div className="opt-footer">
            {rows.length} catégorie{rows.length > 1 ? 's' : ''}
            {rows.length !== all.length && ` sur ${all.length}`}
            <span className="opt-footer-hint">
              <i className="bi bi-info-circle" /> Une catégorie qui contient des produits ne peut pas être supprimée : masquez-la.
            </span>
          </div>
        )}
      </section>

      {subsFor && (
        <SubcategoriesModal
          category={subsFor}
          products={(products ?? []).filter((p) => p.categoryId === subsFor.id)}
          onClose={() => setSubsFor(null)}
          onChanged={reloadSubs}
        />
      )}

      {editing !== undefined && (
        <CategoryFormModal
          key={editing?.id ?? 'new'}
          category={editing}
          nextOrder={nextOrder}
          onClose={() => setEditing(undefined)}
          onSaved={(name, created) => {
            setEditing(undefined);
            done(created ? `Catégorie « ${name} » ajoutée.` : `Catégorie « ${name} » mise à jour.`);
          }}
        />
      )}

      {showPresets && (
        <PresetsModal
          existing={all}
          nextOrder={nextOrder}
          onClose={() => setShowPresets(false)}
          onDone={(names) => {
            setShowPresets(false);
            done(`${names.length} catégorie(s) ajoutée(s) : ${names.join(', ')}.`);
          }}
        />
      )}
    </div>
  );
}

/** Choix des catégories proposées à ajouter d'un coup */
function PresetsModal({
  existing,
  nextOrder,
  onClose,
  onDone,
}: {
  existing: Category[];
  nextOrder: number;
  onClose: () => void;
  onDone: (names: string[]) => void;
}) {
  const taken = new Set(existing.flatMap((c) => [categoryKey(c.name), categoryKey(c.slug.replace(/-/g, ' '))]));
  const available = CATEGORY_PRESETS.filter((p) => !taken.has(categoryKey(p.name)));
  const [picked, setPicked] = useState<Set<string>>(() => new Set(available.map((p) => p.name)));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = (name: string) =>
    setPicked((s) => {
      const next = new Set(s);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });

  const submit = async () => {
    setSaving(true);
    setError(null);
    const added: string[] = [];
    try {
      let order = nextOrder;
      for (const p of CATEGORY_PRESETS.filter((x) => picked.has(x.name))) {
        await api.post('/categories', { name: p.name, icon: p.icon, description: p.description, order: order++, active: true });
        added.push(p.name);
      }
      onDone(added);
    } catch (err) {
      setError(`${(err as Error).message}${added.length ? ` (déjà ajoutées : ${added.join(', ')})` : ''}`);
      setSaving(false);
    }
  };

  return (
    <Modal show onHide={onClose} centered scrollable size="lg" dialogClassName="optm-dialog" contentClassName="optm-content">
      <div className="optm-head">
        <span className="optm-head-icon">
          <i className="bi bi-stars" />
        </span>
        <div className="optm-head-text">
          <span className="optm-eyebrow">Démarrage rapide</span>
          <h2>Catégories proposées</h2>
        </div>
        <button type="button" className="optm-close" onClick={onClose} aria-label="Fermer">
          <i className="bi bi-x-lg" />
        </button>
      </div>
      <Modal.Body className="optm-body">
        {error && (
          <div className="optm-error" role="alert">
            <i className="bi bi-exclamation-circle" />
            {error}
          </div>
        )}
        <p className="text-muted mb-0">Cochez les univers à créer. Vous pourrez ensuite les renommer, changer leur icône ou les masquer.</p>
        <div className="preset-grid">
          {CATEGORY_PRESETS.map((p) => {
            const exists = !available.includes(p);
            const on = picked.has(p.name);
            return (
              <button
                key={p.name}
                type="button"
                role="checkbox"
                aria-checked={exists || on}
                disabled={exists}
                className={`preset-card ${on ? 'active' : ''} ${exists ? 'is-taken' : ''}`}
                onClick={() => toggle(p.name)}
              >
                <span className="cat-tile-icon" style={{ background: gradientFor(p.name) }}>
                  <i className={`bi bi-${p.icon}`} />
                </span>
                <span className="preset-text">
                  <strong>{p.name}</strong>
                  <small>{exists ? 'Déjà dans votre boutique' : p.description}</small>
                </span>
                <span className="preset-check">
                  <i className={`bi ${exists ? 'bi-check2-all' : 'bi-check-lg'}`} />
                </span>
              </button>
            );
          })}
        </div>
      </Modal.Body>
      <div className="optm-foot">
        <span className="optm-foot-info">
          {available.length ? (
            <>
              <button type="button" className="optm-link" onClick={() => setPicked(new Set(picked.size === available.length ? [] : available.map((p) => p.name)))}>
                {picked.size === available.length ? 'Tout décocher' : 'Tout cocher'}
              </button>
            </>
          ) : (
            'Toutes les catégories proposées sont déjà créées.'
          )}
        </span>
        <div className="d-flex gap-2">
          <button type="button" className="espace-btn espace-btn-ghost" onClick={onClose}>
            Fermer
          </button>
          <button type="button" className="espace-btn espace-btn-primary" onClick={submit} disabled={saving || picked.size === 0}>
            {saving ? <Spinner size="sm" /> : <i className="bi bi-plus-lg" />}
            Ajouter {picked.size} catégorie{picked.size > 1 ? 's' : ''}
          </button>
        </div>
      </div>
    </Modal>
  );
}
