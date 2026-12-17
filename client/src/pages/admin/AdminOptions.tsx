import { useMemo, useState } from 'react';
import { Alert, Spinner } from 'react-bootstrap';
import { api } from '../../lib/api';
import { useFetch } from '../../lib/hooks';
import { suggestIcon } from '../../lib/optionIcons';
import type { OptionSet, Product } from '../../lib/types';
import OptionFormModal, { DEFAULT_HEX } from './OptionFormModal';

type Draft = Omit<OptionSet, 'id' | 'createdAt' | 'updatedAt'>;
type Filter = 'all' | 'select' | 'color';

/** Nombre d'étiquettes affichées par ligne avant « +N » */
const MAX_CHIPS = 8;

const formatDate = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

/** Bibliothèque d'options (collection `options`) : tableau + saisie en fenêtre modale */
export default function AdminOptions() {
  const { data, loading, error: loadError, reload } = useFetch<OptionSet[]>('/options');
  const { data: products, reload: reloadProducts } = useFetch<Product[]>('/products?all=1');
  // undefined : fenêtre fermée ; null : nouvelle option
  const [editing, setEditing] = useState<OptionSet | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  /** Produits utilisant chaque option (rapprochement par titre) */
  const usage = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const p of products ?? []) {
      for (const o of p.options) {
        const key = o.name.trim().toLowerCase();
        map.set(key, [...(map.get(key) ?? []), p.name]);
      }
    }
    return map;
  }, [products]);

  const all = data ?? [];
  const counts = {
    all: all.length,
    select: all.filter((o) => o.type !== 'color').length,
    color: all.filter((o) => o.type === 'color').length,
    values: all.reduce((n, o) => n + o.values.length, 0),
  };

  const term = q.trim().toLowerCase();
  const rows = all.filter(
    (o) =>
      (filter === 'all' || (filter === 'color' ? o.type === 'color' : o.type !== 'color')) &&
      (!term || o.name.toLowerCase().includes(term) || o.values.some((v) => v.label.toLowerCase().includes(term))),
  );

  const toggleExpanded = (id: string) =>
    setExpanded((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const remove = async (o: OptionSet) => {
    if (!confirm(`Supprimer l’option « ${o.name} » ?\nLes produits qui l’utilisent déjà la gardent.`)) return;
    setError(null);
    setNotice(null);
    try {
      await api.del(`/options/${o.id}`);
      setNotice(`Option « ${o.name} » supprimée.`);
      reload();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  /** Crée les options déjà utilisées par les produits (regroupées par titre) */
  const importFromProducts = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const list = await api.get<Product[]>('/products?all=1');
      const known = new Set(all.map((o) => o.name.toLowerCase()));
      const merged = new Map<string, Draft>();
      for (const p of list) {
        for (const opt of p.options) {
          const key = opt.name.trim().toLowerCase();
          if (!key || known.has(key)) continue;
          const set = merged.get(key) ?? { name: opt.name.trim(), type: opt.type === 'color' ? 'color' : 'select', values: [] };
          for (const v of opt.values) {
            const label = v.label.trim();
            if (!label || set.values.some((x) => x.label.toLowerCase() === label.toLowerCase())) continue;
            set.values.push(set.type === 'color' ? { label, hex: v.hex ?? DEFAULT_HEX } : { label, icon: v.icon ?? suggestIcon(label) });
          }
          merged.set(key, set);
        }
      }
      const toCreate = [...merged.values()].filter((s) => s.values.length);
      for (const s of toCreate) await api.post('/options', s);
      setNotice(toCreate.length ? `${toCreate.length} option(s) importée(s) : ${toCreate.map((s) => s.name).join(', ')}.` : 'Aucune nouvelle option à importer.');
      reload();
      reloadProducts();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const FILTERS: { key: Filter; label: string; icon: string }[] = [
    { key: 'all', label: 'Toutes', icon: 'bi-grid' },
    { key: 'select', label: 'Boutons', icon: 'bi-ui-radios-grid' },
    { key: 'color', label: 'Couleurs', icon: 'bi-palette' },
  ];

  return (
    <div className="opt-page">
      {/* En-tête */}
      <header className="opt-head">
        <div>
          <span className="opt-eyebrow">
            <i className="bi bi-sliders" /> Catalogue
          </span>
          <h1>Options</h1>
          <p>Couleurs, tailles, finitions… Créez-les une fois, réutilisez-les dans toutes vos fiches produits.</p>
        </div>
        <div className="opt-head-actions">
          <button type="button" className="espace-btn espace-btn-ghost" onClick={importFromProducts} disabled={busy || loading}>
            {busy ? <Spinner size="sm" /> : <i className="bi bi-box-arrow-in-down" />}
            Importer depuis les produits
          </button>
          <button type="button" className="espace-btn espace-btn-primary" onClick={() => setEditing(null)}>
            <i className="bi bi-plus-lg" />
            Nouvelle option
          </button>
        </div>
      </header>

      {/* Résumé */}
      <div className="opt-summary">
        {[
          { tone: 'magenta', icon: 'bi-sliders', value: counts.all, label: 'Options' },
          { tone: 'blue', icon: 'bi-list-ul', value: counts.values, label: 'Valeurs au total' },
          { tone: 'slate', icon: 'bi-ui-radios-grid', value: counts.select, label: 'Boutons avec icônes' },
          { tone: 'amber', icon: 'bi-palette', value: counts.color, label: 'Palettes de couleurs' },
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

      {(error || loadError) && <Alert variant="danger">{error ?? loadError}</Alert>}
      {notice && (
        <Alert variant="success" dismissible onClose={() => setNotice(null)}>
          <i className="bi bi-check-circle me-2" />
          {notice}
        </Alert>
      )}

      {/* Tableau */}
      <section className="opt-panel">
        <div className="opt-toolbar">
          <div className="opt-search">
            <i className="bi bi-search" />
            <input type="search" placeholder="Rechercher une option ou une valeur…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher une option" />
          </div>
          <div className="opt-filters" role="group" aria-label="Filtrer par affichage">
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
              <i className="bi bi-sliders" />
            </span>
            <h2>Aucune option pour l’instant</h2>
            <p>Créez votre première option (ex : Taille → S, M, L) ou récupérez celles déjà utilisées dans vos produits.</p>
            <div className="d-flex gap-2 justify-content-center flex-wrap">
              <button type="button" className="espace-btn espace-btn-ghost" onClick={importFromProducts} disabled={busy}>
                <i className="bi bi-box-arrow-in-down" />
                Importer depuis les produits
              </button>
              <button type="button" className="espace-btn espace-btn-primary" onClick={() => setEditing(null)}>
                <i className="bi bi-plus-lg" />
                Nouvelle option
              </button>
            </div>
          </div>
        ) : !rows.length ? (
          <div className="opt-empty">
            <span className="opt-empty-icon">
              <i className="bi bi-search" />
            </span>
            <h2>Aucun résultat</h2>
            <p>Aucune option ne correspond à « {q || FILTERS.find((f) => f.key === filter)?.label} ».</p>
          </div>
        ) : (
          <table className="opt-table">
            <thead>
              <tr>
                <th>Option</th>
                <th>Valeurs</th>
                <th>Utilisation</th>
                <th>Modifiée</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => {
                const isColor = o.type === 'color';
                const used = usage.get(o.name.trim().toLowerCase()) ?? [];
                const open = expanded.has(o.id);
                const shown = open ? o.values : o.values.slice(0, MAX_CHIPS);
                const hidden = o.values.length - shown.length;
                return (
                  <tr key={o.id}>
                    <td data-label="Option">
                      <div className="opt-name">
                        <span className={`opt-type-icon ${isColor ? 'is-color' : ''}`}>
                          <i className={`bi ${isColor ? 'bi-palette' : 'bi-ui-radios-grid'}`} />
                        </span>
                        <div>
                          <button type="button" className="opt-name-link" onClick={() => setEditing(o)}>
                            {o.name}
                          </button>
                          <div className="opt-name-meta">
                            <span className={`opt-type-pill ${isColor ? 'is-color' : ''}`}>{isColor ? 'Couleurs' : 'Boutons'}</span>
                            {o.values.length} valeur{o.values.length > 1 ? 's' : ''}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td data-label="Valeurs">
                      <div className="opt-values">
                        {shown.map((v) => (
                          <span key={v.label} className={`opt-value ${isColor ? 'is-color' : ''}`}>
                            {isColor ? (
                              <span className="opt-value-swatch" style={{ background: v.hex ?? DEFAULT_HEX }} />
                            ) : (
                              v.icon && <i className={`bi bi-${v.icon}`} />
                            )}
                            {v.label}
                          </span>
                        ))}
                        {hidden > 0 && (
                          <button type="button" className="opt-value-more" onClick={() => toggleExpanded(o.id)}>
                            +{hidden}
                          </button>
                        )}
                        {open && o.values.length > MAX_CHIPS && (
                          <button type="button" className="opt-value-more" onClick={() => toggleExpanded(o.id)}>
                            Réduire
                          </button>
                        )}
                      </div>
                    </td>
                    <td data-label="Utilisation">
                      {used.length ? (
                        <span className="opt-usage" title={used.join('\n')}>
                          <i className="bi bi-box-seam" />
                          {used.length} produit{used.length > 1 ? 's' : ''}
                        </span>
                      ) : (
                        <span className="opt-usage is-none">Non utilisée</span>
                      )}
                    </td>
                    <td data-label="Modifiée" className="opt-date">
                      {formatDate(o.updatedAt ?? o.createdAt)}
                    </td>
                    <td className="opt-actions">
                      <button type="button" className="opt-action" onClick={() => setEditing(o)} aria-label={`Modifier ${o.name}`} title="Modifier">
                        <i className="bi bi-pencil" />
                      </button>
                      <button type="button" className="opt-action is-danger" onClick={() => remove(o)} aria-label={`Supprimer ${o.name}`} title="Supprimer">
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
            {rows.length} option{rows.length > 1 ? 's' : ''} affichée{rows.length > 1 ? 's' : ''}
            {rows.length !== all.length && ` sur ${all.length}`}
            <span className="opt-footer-hint">
              <i className="bi bi-info-circle" /> Ajoutez une option à un produit depuis sa fiche : « Ajouter depuis Options… »
            </span>
          </div>
        )}
      </section>

      {editing !== undefined && (
        <OptionFormModal
          key={editing?.id ?? 'new'}
          option={editing}
          onClose={() => setEditing(undefined)}
          onSaved={(name, created) => {
            setEditing(undefined);
            setError(null);
            setNotice(created ? `Option « ${name} » ajoutée.` : `Option « ${name} » mise à jour.`);
            reload();
          }}
        />
      )}
    </div>
  );
}
