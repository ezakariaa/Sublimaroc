import { useState, type FormEvent } from 'react';
import { Modal, Spinner } from 'react-bootstrap';
import IconPicker from '../../components/IconPicker';
import { api, fileUrl } from '../../lib/api';
import { CATEGORY_ICON_GROUPS, CATEGORY_PRESETS, categoryKey, slugPreview } from '../../lib/categoryPresets';
import type { Category } from '../../lib/types';
import { gradientFor } from '../../lib/visuals';

type Draft = Omit<Category, 'id'>;

interface Props {
  /** null : nouvelle catégorie */
  category: Category | null;
  /** Ordre proposé pour une nouvelle catégorie (à la fin de la liste) */
  nextOrder: number;
  onClose: () => void;
  onSaved: (name: string, created: boolean) => void;
}

const DESC_MAX = 160;

/** Icône proposée d'après le nom (« Roll-up & PLV » → easel2), en s'appuyant sur les catégories proposées */
const iconFromName = (name: string) => {
  const key = categoryKey(name);
  if (!key) return undefined;
  // Nom identique, ou début de nom tapé (au moins 4 lettres)
  return CATEGORY_PRESETS.find((p) => {
    const k = categoryKey(p.name);
    return k === key || (key.length >= 4 && k.startsWith(key));
  })?.icon;
};

/** Fenêtre d'ajout / de modification d'une catégorie de produits */
export default function CategoryFormModal({ category, nextOrder, onClose, onSaved }: Props) {
  const [draft, setDraft] = useState<Draft>(() => {
    if (!category) return { name: '', slug: '', description: '', icon: 'tag', order: nextOrder, active: true };
    const { id: _id, ...rest } = category;
    return { description: '', icon: 'tag', ...rest };
  });
  // Le lien suit le nom tant qu'il n'a pas été modifié à la main
  const [slugTouched, setSlugTouched] = useState(Boolean(category));
  const [iconTouched, setIconTouched] = useState(Boolean(category));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const onImage = async (files: FileList | null) => {
    const file = Array.from(files ?? []).find((f) => f.type.startsWith('image/'));
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const { url } = await api.upload(file, 'categories');
      setDraft((d) => ({ ...d, image: url }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const slug = slugTouched ? slugPreview(draft.slug) : slugPreview(draft.name);

  const setName = (name: string) => {
    const icon = !iconTouched ? (iconFromName(name) ?? draft.icon) : draft.icon;
    setDraft({ ...draft, name, icon });
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (draft.name.trim().length < 2) {
      setError('Donnez un nom à la catégorie (2 caractères minimum).');
      return;
    }
    // image vide (et non absente) pour qu'un retrait d'image soit bien enregistré
    const payload = { ...draft, name: draft.name.trim(), description: draft.description?.trim() ?? '', slug, image: draft.image ?? '' };
    setSaving(true);
    try {
      if (category) await api.put(`/categories/${category.id}`, payload);
      else await api.post('/categories', payload);
      onSaved(payload.name, !category);
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  };

  const icon = draft.icon || 'tag';

  return (
    <Modal show onHide={onClose} centered scrollable size="lg" dialogClassName="optm-dialog" contentClassName="optm-content">
      <form onSubmit={onSubmit} className="option-modal-form" noValidate>
        <div className="optm-head">
          <span className="optm-head-icon cat-head-icon" style={{ background: gradientFor(slug || 'x') }}>
            {draft.image ? <img src={fileUrl(draft.image)} alt="" /> : <i className={`bi bi-${icon}`} />}
          </span>
          <div className="optm-head-text">
            <span className="optm-eyebrow">{category ? 'Modifier la catégorie' : 'Nouvelle catégorie'}</span>
            <h2>{draft.name.trim() || 'Sans nom'}</h2>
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

          {/* 1. Nom + icône */}
          <section className="optm-section">
            <label className="optm-label" htmlFor="cat-name">
              <span className="optm-step">1</span> Nom et icône
            </label>
            <div className="cat-name-row">
              <IconPicker
                value={draft.icon}
                groups={CATEGORY_ICON_GROUPS}
                label={draft.name || 'catégorie'}
                className="cat-icon-btn"
                onChange={(i) => {
                  setIconTouched(true);
                  setDraft({ ...draft, icon: i ?? 'tag' });
                }}
              />
              <input
                id="cat-name"
                className="optm-input optm-input-lg"
                autoFocus
                maxLength={60}
                placeholder="ex : Roll-up & PLV"
                value={draft.name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="cat-slug">
              <i className="bi bi-link-45deg" />
              <span className="cat-slug-base">/boutique/</span>
              <input
                aria-label="Lien de la catégorie"
                value={slug}
                placeholder="lien-automatique"
                onChange={(e) => {
                  setSlugTouched(true);
                  setDraft({ ...draft, slug: e.target.value });
                }}
              />
              {slugTouched && !category && (
                <button
                  type="button"
                  className="optm-link"
                  onClick={() => {
                    setSlugTouched(false);
                    setDraft({ ...draft, slug: '' });
                  }}
                >
                  Auto
                </button>
              )}
            </div>
          </section>

          {/* Image */}
          <section className="optm-section">
            <div className="optm-label-row">
              <div className="optm-label">
                <span className="optm-step">
                  <i className="bi bi-image" />
                </span>{' '}
                Image <span className="cat-optional">facultative</span>
              </div>
              <span className="pfm-hint-inline">Remplace l’icône sur l’accueil. Format paysage conseillé.</span>
            </div>
            {draft.image ? (
              <div className="cat-image">
                <img src={fileUrl(draft.image)} alt={`Image de ${draft.name}`} />
                <div className="cat-image-actions">
                  <label className="espace-btn espace-btn-ghost">
                    {uploading ? <Spinner size="sm" /> : <i className="bi bi-arrow-repeat" />} Remplacer
                    <input type="file" hidden accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => onImage(e.target.files)} />
                  </label>
                  <button type="button" className="espace-btn espace-btn-ghost cat-image-remove" onClick={() => setDraft({ ...draft, image: undefined })}>
                    <i className="bi bi-trash3" /> Retirer
                  </button>
                </div>
              </div>
            ) : (
              <label
                className={`pfm-drop cat-drop ${dragOver ? 'is-over' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  onImage(e.dataTransfer.files);
                }}
              >
                {uploading ? <Spinner size="sm" /> : <i className="bi bi-cloud-arrow-up" />}
                <span>{uploading ? 'Envoi…' : 'Ajouter une image'}</span>
                <small>ou glissez-la ici · PNG, JPG, WebP</small>
                <input type="file" hidden accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => onImage(e.target.files)} />
              </label>
            )}
          </section>

          {/* 2. Description */}
          <section className="optm-section">
            <div className="optm-label-row">
              <label className="optm-label" htmlFor="cat-desc">
                <span className="optm-step">2</span> Description
              </label>
              <span className={`cat-counter ${(draft.description?.length ?? 0) > DESC_MAX - 20 ? 'is-warn' : ''}`}>
                {draft.description?.length ?? 0}/{DESC_MAX}
              </span>
            </div>
            <textarea
              id="cat-desc"
              className="optm-input"
              rows={2}
              maxLength={DESC_MAX}
              placeholder="Une phrase affichée sous le nom, sur l’accueil et dans la boutique."
              value={draft.description ?? ''}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
            />
          </section>

          {/* 3. Visibilité + ordre */}
          <section className="optm-section">
            <div className="optm-label">
              <span className="optm-step">3</span> Publication
            </div>
            <div className="cat-publish">
              <button
                type="button"
                role="switch"
                aria-checked={draft.active}
                className={`cat-visibility ${draft.active ? 'is-on' : ''}`}
                onClick={() => setDraft({ ...draft, active: !draft.active })}
              >
                <span className="cat-switch" />
                <span className="cat-visibility-text">
                  <strong>{draft.active ? 'Visible dans la boutique' : 'Masquée'}</strong>
                  <small>{draft.active ? 'Affichée dans le menu, l’accueil et la boutique.' : 'Invisible pour les clients, conservée ici.'}</small>
                </span>
              </button>
              <label className="cat-order">
                <span>Position</span>
                <input type="number" min={0} value={draft.order} onChange={(e) => setDraft({ ...draft, order: Number(e.target.value) })} />
              </label>
            </div>
          </section>

          {/* Aperçu */}
          <section className="optm-preview">
            <div className="optm-preview-title">
              <i className="bi bi-eye" /> Aperçu sur l’accueil
            </div>
            <div className="cat-preview">
              <div className={`category-tile text-center ${draft.image ? 'has-photo' : ''}`}>
                {draft.image ? (
                  <span className="tile-photo">
                    <img src={fileUrl(draft.image)} alt="" />
                  </span>
                ) : (
                  <span className="tile-icon" style={{ background: gradientFor(slug || 'x') }}>
                    <i className={`bi bi-${icon}`} />
                  </span>
                )}
                <div className="fw-semibold">{draft.name.trim() || 'Nom de la catégorie'}</div>
                <div className="small text-muted mt-1">{draft.description?.trim() || 'Description de la catégorie'}</div>
              </div>
            </div>
          </section>
        </Modal.Body>

        <div className="optm-foot">
          <span className="optm-foot-info">
            <i className="bi bi-cloud-check" /> Enregistrée dans <code>categories</code> · image en base64
          </span>
          <div className="d-flex gap-2">
            <button type="button" className="espace-btn espace-btn-ghost" onClick={onClose}>
              Annuler
            </button>
            <button type="submit" className="espace-btn espace-btn-primary" disabled={saving || uploading}>
              {saving ? <Spinner size="sm" /> : <i className="bi bi-check2" />}
              {category ? 'Enregistrer' : 'Ajouter la catégorie'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
