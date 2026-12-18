import { useState } from 'react';
import { Alert, Spinner } from 'react-bootstrap';
import { BannerPriceBadge, BannerText, PriceRibbon, bannerBackground, priceSummary } from '../../components/HeroBanner';
import { api } from '../../lib/api';
import { useFetch } from '../../lib/hooks';
import type { HeroBanner } from '../../lib/types';
import BannerFormModal from './BannerFormModal';

const formatDate = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

/** Bannières du hero de l'accueil (collection `banners`) */
export default function AdminBanners() {
  const { data, loading, error: loadError, reload } = useFetch<HeroBanner[]>('/banners?all=1');
  // undefined : fenêtre fermée ; null : nouvelle bannière
  const [editing, setEditing] = useState<HeroBanner | null | undefined>(undefined);
  const [prefill, setPrefill] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const all = data ?? [];
  const active = all.filter((b) => b.active);
  const nextOrder = all.length ? Math.max(...all.map((b) => b.order)) + 1 : 0;

  const openNew = (withCurrent: boolean) => {
    setPrefill(withCurrent);
    setEditing(null);
  };

  const run = async (id: string, action: () => Promise<unknown>, message?: string) => {
    setBusyId(id);
    setError(null);
    try {
      await action();
      if (message) setNotice(message);
      reload();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const toggle = (b: HeroBanner) =>
    run(b.id, () => api.patch(`/banners/${b.id}`, { active: !b.active }), b.active ? 'Bannière masquée.' : 'Bannière affichée sur l’accueil.');

  /** Échange la position avec la bannière voisine */
  const move = (i: number, dir: -1 | 1) => {
    const a = all[i];
    const b = all[i + dir];
    if (!a || !b) return;
    const [oa, ob] = a.order === b.order ? [b.order + (dir === 1 ? 1 : -1), a.order] : [b.order, a.order];
    run(a.id, async () => {
      await api.patch(`/banners/${a.id}`, { order: Math.max(0, oa) });
      await api.patch(`/banners/${b.id}`, { order: Math.max(0, ob) });
    });
  };

  const remove = (b: HeroBanner) => {
    if (!window.confirm(`Supprimer la bannière « ${b.title} » ?`)) return;
    run(b.id, () => api.del(`/banners/${b.id}`), 'Bannière supprimée.');
  };

  return (
    <div className="opt-page">
      <header className="opt-head">
        <div>
          <span className="opt-eyebrow">
            <i className="bi bi-window-stack" /> Accueil
          </span>
          <h1>Bannières hero</h1>
          <p>Le grand bandeau en haut de l’accueil : tag, titre, titre coloré animé, description et image de fond.</p>
        </div>
        <div className="opt-head-actions">
          <button type="button" className="espace-btn espace-btn-primary" onClick={() => openNew(false)}>
            <i className="bi bi-plus-lg" />
            Nouvelle bannière
          </button>
        </div>
      </header>

      <div className="opt-summary">
        {[
          { tone: 'magenta', icon: 'bi-window-stack', value: all.length, label: 'Bannières' },
          { tone: 'blue', icon: 'bi-eye', value: active.length, label: 'Affichées' },
          { tone: 'slate', icon: 'bi-eye-slash', value: all.length - active.length, label: 'Masquées' },
          { tone: 'amber', icon: 'bi-image', value: all.filter((b) => b.image).length, label: 'Avec image de fond' },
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

      {!loading && all.length > 0 && (
        <div className="bn-info">
          <i className="bi bi-info-circle" />
          {active.length === 0
            ? 'Aucune bannière affichée : l’accueil montre le texte par défaut.'
            : active.length === 1
              ? 'Une seule bannière affichée : elle reste fixe sur l’accueil.'
              : `${active.length} bannières affichées : elles défilent toutes les 7 secondes, dans l’ordre ci-dessous.`}
        </div>
      )}

      <section className="opt-panel">
        {loading ? (
          <div className="opt-empty">
            <Spinner />
          </div>
        ) : !all.length ? (
          <div className="opt-empty">
            <span className="opt-empty-icon">
              <i className="bi bi-window-stack" />
            </span>
            <h2>Aucune bannière pour l’instant</h2>
            <p>L’accueil affiche le texte par défaut. Créez une bannière, ou partez du texte actuel pour le modifier.</p>
            <div className="d-flex gap-2 justify-content-center flex-wrap">
              <button type="button" className="espace-btn espace-btn-ghost" onClick={() => openNew(true)}>
                <i className="bi bi-files" /> Partir du texte actuel
              </button>
              <button type="button" className="espace-btn espace-btn-primary" onClick={() => openNew(false)}>
                <i className="bi bi-plus-lg" /> Nouvelle bannière
              </button>
            </div>
          </div>
        ) : (
          <ul className="bn-list">
            {all.map((b, i) => (
              <li key={b.id} className={`bn-row${b.active ? '' : ' is-off'}`}>
                <button type="button" className={`bn-thumb hero${b.image ? ' has-image' : ''}`} style={bannerBackground(b)} onClick={() => setEditing(b)} aria-label={`Modifier « ${b.title} »`}>
                  <PriceRibbon banner={b} animate={false} />
                  <span className={`bn-thumb-inner${b.price != null && (b.priceStyle ?? 'tag') !== 'card' && b.priceStyle !== 'ribbon' ? ' has-stamp' : ''}`}>
                    <BannerText banner={b} animate={false} />
                  </span>
                  <span className={`bn-thumb-stamp is-${b.priceStyle ?? 'tag'}`}>
                    <BannerPriceBadge banner={b} animate={false} />
                  </span>
                </button>
                <div className="bn-meta">
                  <div className="bn-meta-top">
                    <span className={`bn-status ${b.active ? 'is-on' : ''}`}>
                      <i className={`bi ${b.active ? 'bi-eye' : 'bi-eye-slash'}`} /> {b.active ? 'Affichée' : 'Masquée'}
                    </span>
                    <span className="bn-pos">Position {b.order}</span>
                  </div>
                  <button type="button" className="bn-title" onClick={() => setEditing(b)}>
                    {b.title} {b.highlight && <span className="text-gradient">{b.highlight}</span>}
                  </button>
                  {b.tag && (
                    <div className="bn-tag">
                      <i className="bi bi-tag" /> {b.tag}
                    </div>
                  )}
                  <div className="bn-sub">
                    {priceSummary(b) && (
                      <span className="bn-sub-price">
                        <i className="bi bi-tag-fill" /> {priceSummary(b)}
                      </span>
                    )}
                    <span>
                      <i className={`bi ${b.image ? 'bi-image' : 'bi-palette'}`} /> {b.image ? `Image de fond · assombrie à ${b.overlay} %` : 'Fond par défaut'}
                    </span>
                    <span>
                      <i className="bi bi-clock-history" /> Modifiée le {formatDate(b.updatedAt)}
                    </span>
                  </div>
                </div>
                <div className="bn-actions">
                  <button type="button" role="switch" aria-checked={b.active} className={`bn-switch ${b.active ? 'is-on' : ''}`} onClick={() => toggle(b)} disabled={busyId === b.id} title={b.active ? 'Masquer' : 'Afficher'}>
                    <span />
                  </button>
                  <div className="bn-btns">
                    <button type="button" className="opt-action" title="Monter" aria-label="Monter" disabled={i === 0 || busyId !== null} onClick={() => move(i, -1)}>
                      <i className="bi bi-arrow-up" />
                    </button>
                    <button type="button" className="opt-action" title="Descendre" aria-label="Descendre" disabled={i === all.length - 1 || busyId !== null} onClick={() => move(i, 1)}>
                      <i className="bi bi-arrow-down" />
                    </button>
                    <button type="button" className="opt-action" title="Modifier" aria-label="Modifier" onClick={() => setEditing(b)}>
                      <i className="bi bi-pencil" />
                    </button>
                    <button type="button" className="opt-action is-danger" title="Supprimer" aria-label="Supprimer" disabled={busyId === b.id} onClick={() => remove(b)}>
                      <i className="bi bi-trash3" />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {editing !== undefined && (
        <BannerFormModal
          banner={editing}
          nextOrder={nextOrder}
          prefill={prefill}
          onClose={() => setEditing(undefined)}
          onSaved={(created) => {
            setEditing(undefined);
            setNotice(created ? 'Bannière créée.' : 'Bannière enregistrée.');
            reload();
          }}
        />
      )}
    </div>
  );
}
