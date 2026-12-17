import { useMemo, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Modal, Spinner } from 'react-bootstrap';
import { api, fileUrl } from '../../lib/api';
import { invalidateSubcategories, useFetch } from '../../lib/hooks';
import type { Category, Product, Subcategory } from '../../lib/types';
import { gradientFor } from '../../lib/visuals';

interface Props {
  category: Category;
  products: Product[];
  onClose: () => void;
  /** appelé après chaque modification, pour rafraîchir le tableau des catégories */
  onChanged: () => void;
}

/** Sous-catégories d'une catégorie : ajout (plusieurs d'un coup avec des virgules), renommage, ordre, visibilité, suppression.
 *  Chaque action est enregistrée tout de suite dans la collection subcategories. */
export default function SubcategoriesModal({ category, products, onClose, onChanged }: Props) {
  const { data, loading, reload } = useFetch<Subcategory[]>(`/subcategories?category=${category.id}&all=1`);
  const [draft, setDraft] = useState('');
  const [names, setNames] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const list = useMemo(() => [...(data ?? [])].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'fr')), [data]);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of products) if (p.subcategoryId) m.set(p.subcategoryId, (m.get(p.subcategoryId) ?? 0) + 1);
    return m;
  }, [products]);
  const unassigned = products.filter((p) => p.categoryId === category.id && !list.some((s) => s.id === p.subcategoryId)).length;

  const after = (msg: string) => {
    setError(null);
    setNotice(msg);
    invalidateSubcategories();
    reload();
    onChanged();
  };

  const run = async (key: string, fn: () => Promise<string>) => {
    setBusy(key);
    setNotice(null);
    try {
      after(await fn());
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const save = (s: Subcategory, patch: Partial<Subcategory>) =>
    api.put(`/subcategories/${s.id}`, { categoryId: s.categoryId, name: s.name, slug: patch.name ? undefined : s.slug, order: s.order, active: s.active, ...patch });

  const add = (e?: FormEvent) => {
    e?.preventDefault();
    const wanted = draft
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean);
    if (!wanted.length) return;
    const taken = new Set(list.map((s) => s.name.toLowerCase()));
    const dup = wanted.find((w) => taken.has(w.toLowerCase()));
    if (dup) {
      setError(`« ${dup} » existe déjà dans cette catégorie.`);
      return;
    }
    void run('add', async () => {
      let order = list.length ? Math.max(...list.map((s) => s.order)) + 1 : 1;
      for (const name of wanted) await api.post('/subcategories', { categoryId: category.id, name, order: order++, active: true });
      setDraft('');
      return wanted.length > 1 ? `${wanted.length} sous-catégories ajoutées.` : `« ${wanted[0]} » ajoutée.`;
    });
  };

  const rename = (s: Subcategory) => {
    const next = (names[s.id] ?? s.name).trim();
    if (next === s.name) return;
    if (next.length < 2) {
      setError('Le nom doit faire au moins 2 caractères.');
      setNames((n) => ({ ...n, [s.id]: s.name }));
      return;
    }
    void run(s.id, async () => {
      await save(s, { name: next });
      return `Renommée en « ${next} ».`;
    });
  };

  const move = (s: Subcategory, dir: -1 | 1) => {
    const arr = [...list];
    const i = arr.findIndex((x) => x.id === s.id);
    const j = i + dir;
    if (j < 0 || j >= arr.length) return;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    void run(s.id, async () => {
      // renumérote 1, 2, 3… pour garder un ordre propre
      await Promise.all(arr.map((x, k) => (x.order === k + 1 ? null : save(x, { order: k + 1 }))));
      return 'Ordre mis à jour.';
    });
  };

  const toggle = (s: Subcategory) =>
    run(s.id, async () => {
      await save(s, { active: !s.active });
      return `« ${s.name} » est maintenant ${s.active ? 'masquée' : 'visible'}.`;
    });

  const remove = (s: Subcategory) => {
    const n = counts.get(s.id) ?? 0;
    const msg = n
      ? `Supprimer « ${s.name} » ? Ses ${n} produit(s) resteront dans « ${category.name} », sans sous-catégorie.`
      : `Supprimer « ${s.name} » ?`;
    if (!window.confirm(msg)) return;
    void run(s.id, async () => {
      await api.del(`/subcategories/${s.id}`);
      return `« ${s.name} » supprimée.`;
    });
  };

  const onNameKey = (e: KeyboardEvent<HTMLInputElement>, s: Subcategory) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      (e.target as HTMLInputElement).blur();
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      setNames((n) => ({ ...n, [s.id]: s.name }));
    }
  };

  return (
    <Modal show onHide={onClose} centered scrollable dialogClassName="optm-dialog" contentClassName="optm-content">
      <div className="optm-head">
        <span className="optm-head-icon cat-head-icon" style={{ background: gradientFor(category.slug) }}>
          {category.image ? <img src={fileUrl(category.image)} alt="" /> : <i className={`bi bi-${category.icon ?? 'tag'}`} />}
        </span>
        <div className="optm-head-text">
          <span className="optm-eyebrow">Sous-catégories</span>
          <h2>{category.name}</h2>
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
        {notice && !error && (
          <div className="sub-notice" role="status">
            <i className="bi bi-check-circle" /> {notice}
          </div>
        )}

        <p className="sub-intro">
          Elles s'affichent comme titres dans le méga-menu, avec leurs produits en dessous. Exemple pour « Carterie » :
          <em> Cartes de visite PVC, Cartes de visite luxe, Cartes de fidélité…</em>
        </p>

        <form className="optm-add" onSubmit={add}>
          <input
            className="optm-add-input"
            placeholder="Nom de la sous-catégorie (plusieurs : séparez par des virgules)"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            aria-label="Nouvelle sous-catégorie"
            maxLength={400}
          />
          <button type="submit" className="optm-add-btn" disabled={!draft.trim() || busy === 'add'}>
            {busy === 'add' ? <Spinner size="sm" /> : <i className="bi bi-plus-lg" />} Ajouter
          </button>
        </form>

        {loading && !data ? (
          <div className="text-center py-4">
            <Spinner size="sm" />
          </div>
        ) : !list.length ? (
          <div className="sub-empty">
            <i className="bi bi-diagram-3" />
            <span>Aucune sous-catégorie pour l'instant.</span>
          </div>
        ) : (
          <ol className="sub-list">
            {list.map((s, i) => {
              const n = counts.get(s.id) ?? 0;
              const isBusy = busy === s.id;
              return (
                <li key={s.id} className={`sub-row ${s.active ? '' : 'is-hidden'}`}>
                  <span className="sub-num">{i + 1}</span>
                  <span className="sub-arrows">
                    <button type="button" onClick={() => move(s, -1)} disabled={Boolean(busy) || i === 0} aria-label={`Monter ${s.name}`} title="Monter">
                      <i className="bi bi-chevron-up" />
                    </button>
                    <button
                      type="button"
                      onClick={() => move(s, 1)}
                      disabled={Boolean(busy) || i === list.length - 1}
                      aria-label={`Descendre ${s.name}`}
                      title="Descendre"
                    >
                      <i className="bi bi-chevron-down" />
                    </button>
                  </span>
                  <input
                    className="sub-name"
                    value={names[s.id] ?? s.name}
                    onChange={(e) => setNames((x) => ({ ...x, [s.id]: e.target.value }))}
                    onBlur={() => rename(s)}
                    onKeyDown={(e) => onNameKey(e, s)}
                    aria-label={`Nom de ${s.name}`}
                    maxLength={60}
                  />
                  <span className={`sub-count ${n ? '' : 'is-none'}`} title="Produits rattachés">
                    {n} produit{n > 1 ? 's' : ''}
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={s.active}
                    aria-label={`Visibilité de ${s.name}`}
                    title={s.active ? 'Visible dans le menu' : 'Masquée'}
                    className={`cat-status sub-status ${s.active ? 'is-on' : ''}`}
                    onClick={() => toggle(s)}
                    disabled={isBusy}
                  >
                    <span className="cat-switch" />
                  </button>
                  <button type="button" className="opt-action is-danger" onClick={() => remove(s)} disabled={isBusy} aria-label={`Supprimer ${s.name}`} title="Supprimer">
                    {isBusy ? <Spinner size="sm" /> : <i className="bi bi-trash3" />}
                  </button>
                </li>
              );
            })}
          </ol>
        )}

        {unassigned > 0 && (
          <div className="sub-hint">
            <i className="bi bi-info-circle" />
            {unassigned} produit{unassigned > 1 ? 's' : ''} de cette catégorie {unassigned > 1 ? "n'ont" : "n'a"} pas de sous-catégorie : choisissez-la
            dans la fiche produit (étape « Informations »). Dans le menu, ils apparaissent sous « Autres produits ».
          </div>
        )}
      </Modal.Body>

      <div className="optm-foot">
        <span className="optm-foot-info">
          <i className="bi bi-cloud-check" /> Enregistré au fur et à mesure dans <code>subcategories</code>
        </span>
        <button type="button" className="espace-btn espace-btn-primary" onClick={onClose}>
          Terminé
        </button>
      </div>
    </Modal>
  );
}
