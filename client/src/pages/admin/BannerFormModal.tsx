import { useState, type FormEvent } from 'react';
import { Modal, Spinner } from 'react-bootstrap';
import { BannerPriceBadge, BannerText, DEFAULT_BANNER, PRICE_MODES, PriceRibbon, bannerBackground } from '../../components/HeroBanner';
import { api, fileUrl } from '../../lib/api';
import type { HeroBanner } from '../../lib/types';

type Draft = Omit<HeroBanner, 'id' | 'createdAt' | 'updatedAt'>;

interface Props {
  /** null : nouvelle bannière */
  banner: HeroBanner | null;
  /** Position proposée pour une nouvelle bannière */
  nextOrder: number;
  /** Pré-remplir avec le texte actuel de l'accueil */
  prefill?: boolean;
  onClose: () => void;
  onSaved: (created: boolean) => void;
}

const LIMITS = { tag: 60, title: 120, highlight: 80, description: 320, priceUnit: 24, priceNote: 70 } as const;

const NO_PRICE = { price: null, priceMode: 'from' as const, priceUnit: '', priceNote: '', priceStyle: 'tag' as const };

/** « 2,50 » → 2.5 ; vide → null ; illisible → NaN */
const parseAmount = (v: string) => {
  const t = v.replace(/\s/g, '').replace(',', '.');
  return t === '' ? null : Number(t);
};

function Counter({ value, max }: { value: string; max: number }) {
  return <span className={`cat-counter ${value.length > max - 15 ? 'is-warn' : ''}`}>{value.length}/{max}</span>;
}

/** Fenêtre d'ajout / de modification d'une bannière du hero */
export default function BannerFormModal({ banner, nextOrder, prefill, onClose, onSaved }: Props) {
  const [draft, setDraft] = useState<Draft>(() => {
    if (banner) {
      const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = banner;
      return { ...NO_PRICE, ...rest };
    }
    const base = prefill ? DEFAULT_BANNER : { tag: '', title: '', highlight: '', description: '', image: '', overlay: 55 };
    return { ...NO_PRICE, ...base, active: true, order: nextOrder };
  });
  // Montant saisi tel quel (virgule acceptée), converti à l'enregistrement
  const [priceText, setPriceText] = useState(() => (banner?.price != null ? String(banner.price).replace('.', ',') : ''));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  // Change à chaque modification : l'aperçu rejoue l'animation
  const [previewKey, setPreviewKey] = useState(0);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const onImage = async (files: FileList | null) => {
    const file = Array.from(files ?? []).find((f) => f.type.startsWith('image/'));
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const { url } = await api.upload(file, 'banners');
      set('image', url);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!draft.title.trim()) {
      setError('Saisissez au moins le titre 1.');
      return;
    }
    const amount = parseAmount(priceText);
    if (amount !== null && (Number.isNaN(amount) || amount < 0)) {
      setError('Prix invalide : saisissez un nombre, par exemple 49 ou 2,50.');
      return;
    }
    if (amount !== null && draft.priceMode === 'custom' && !draft.priceUnit.trim()) {
      setError('Précisez l’unité du prix (ex : 100 cartes, ml).');
      return;
    }
    const payload = {
      ...draft,
      tag: draft.tag.trim(),
      title: draft.title.trim(),
      highlight: draft.highlight.trim(),
      description: draft.description.trim(),
      price: amount,
      priceUnit: draft.priceUnit.trim(),
      priceNote: draft.priceNote.trim(),
    };
    setSaving(true);
    try {
      if (banner) await api.put(`/banners/${banner.id}`, payload);
      else await api.post('/banners', payload);
      onSaved(!banner);
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  };

  const previewAmount = parseAmount(priceText);
  const preview = {
    ...draft,
    price: previewAmount !== null && !Number.isNaN(previewAmount) ? previewAmount : null,
    title: draft.title.trim() || 'Titre 1',
    highlight: draft.highlight.trim(),
  };

  return (
    <Modal show onHide={onClose} centered scrollable size="lg" dialogClassName="optm-dialog bn-dialog" contentClassName="optm-content">
      <form onSubmit={onSubmit} className="option-modal-form" noValidate>
        <div className="optm-head">
          <span className="optm-head-icon bn-head-icon">
            <i className="bi bi-window-stack" />
          </span>
          <div className="optm-head-text">
            <span className="optm-eyebrow">{banner ? 'Modifier la bannière' : 'Nouvelle bannière'}</span>
            <h2>{[draft.title, draft.highlight].filter((t) => t.trim()).join(' ') || 'Sans titre'}</h2>
          </div>
          <button type="button" className="optm-close" onClick={onClose} aria-label="Fermer">
            <i className="bi bi-x-lg" />
          </button>
        </div>

        <Modal.Body className="optm-body">
          {/* Aperçu en direct */}
          <section className="bn-live">
            <div className="optm-preview-title d-flex justify-content-between align-items-center">
              <span>
                <i className="bi bi-eye" /> Aperçu sur l’accueil
              </span>
              <button type="button" className="bn-replay" onClick={() => setPreviewKey((k) => k + 1)}>
                <i className="bi bi-play-circle" /> Rejouer l’animation
              </button>
            </div>
            <div className={`bn-preview hero${draft.image ? ' has-image' : ''}`} style={bannerBackground(draft)}>
              <PriceRibbon key={`r${previewKey}${draft.priceStyle}`} banner={preview} />
              <div className="bn-preview-inner">
                <BannerText key={`t${previewKey}${draft.priceStyle}`} banner={preview} />
              </div>
              <div className="bn-preview-stamp">
                <BannerPriceBadge key={`s${previewKey}${draft.priceStyle}`} banner={preview} delay={0.6} />
              </div>
            </div>
          </section>

          {error && (
            <div className="optm-error" role="alert">
              <i className="bi bi-exclamation-circle" />
              {error}
            </div>
          )}

          {/* 1. Textes */}
          <section className="optm-section">
            <div className="optm-label">
              <span className="optm-step">1</span> Textes
            </div>
            <div className="bn-fields">
              <label className="bn-field">
                <span className="bn-field-head">
                  Tag <small>petite étiquette au-dessus du titre</small>
                  <Counter value={draft.tag} max={LIMITS.tag} />
                </span>
                <input className="optm-input" maxLength={LIMITS.tag} placeholder="ex : Atelier d’impression au Maroc" value={draft.tag} onChange={(e) => set('tag', e.target.value)} />
              </label>
              <label className="bn-field">
                <span className="bn-field-head">
                  Titre 1 <small>en blanc</small>
                  <Counter value={draft.title} max={LIMITS.title} />
                </span>
                <input
                  className="optm-input optm-input-lg"
                  autoFocus
                  maxLength={LIMITS.title}
                  placeholder="ex : Donnez vie à vos idées avec"
                  value={draft.title}
                  onChange={(e) => set('title', e.target.value)}
                />
              </label>
              <label className="bn-field">
                <span className="bn-field-head">
                  Titre 2 <small className="bn-grad-hint">coloré et animé</small>
                  <Counter value={draft.highlight} max={LIMITS.highlight} />
                </span>
                <input
                  className="optm-input optm-input-lg"
                  maxLength={LIMITS.highlight}
                  placeholder="ex : l’impression personnalisée"
                  value={draft.highlight}
                  onChange={(e) => set('highlight', e.target.value)}
                />
              </label>
              <label className="bn-field">
                <span className="bn-field-head">
                  Description
                  <Counter value={draft.description} max={LIMITS.description} />
                </span>
                <textarea
                  className="optm-input"
                  rows={3}
                  maxLength={LIMITS.description}
                  placeholder="Une ou deux phrases sous le titre."
                  value={draft.description}
                  onChange={(e) => set('description', e.target.value)}
                />
              </label>
            </div>
          </section>

          {/* 2. Prix */}
          <section className="optm-section">
            <div className="optm-label-row">
              <div className="optm-label">
                <span className="optm-step">2</span> Prix <span className="cat-optional">facultatif</span>
              </div>
              <span className="pfm-hint-inline">Laissez le montant vide : aucun prix ne s’affiche.</span>
            </div>
            <div className="bn-price">
              <div className="bn-price-row">
                <label className="bn-amount">
                  <span>Montant</span>
                  <span className="bn-amount-input">
                    <input inputMode="decimal" placeholder="ex : 49 ou 2,50" value={priceText} onChange={(e) => setPriceText(e.target.value)} />
                    <em>DH</em>
                  </span>
                </label>
                {priceText.trim() !== '' && (
                  <button type="button" className="bn-price-clear" onClick={() => setPriceText('')}>
                    <i className="bi bi-x-circle" /> Retirer le prix
                  </button>
                )}
              </div>
              <div className="bn-styles" role="radiogroup" aria-label="Style du prix">
                <span className="bn-styles-label">Style</span>
                {([
                  { key: 'card', label: 'Encart sous le texte', icon: 'bi-card-text' },
                  { key: 'stamp', label: 'Pastille ronde', icon: 'bi-patch-check' },
                  { key: 'tag', label: 'Étiquette suspendue', icon: 'bi-tag' },
                  { key: 'ribbon', label: 'Ruban en coin', icon: 'bi-bookmark-star' },
                ] as const).map((st) => (
                  <button
                    key={st.key}
                    type="button"
                    role="radio"
                    aria-checked={draft.priceStyle === st.key}
                    className={`bn-style ${draft.priceStyle === st.key ? 'is-on' : ''}`}
                    onClick={() => set('priceStyle', st.key)}
                  >
                    <i className={`bi ${st.icon}`} /> {st.label}
                  </button>
                ))}
              </div>
              <div className="bn-modes" role="radiogroup" aria-label="Affichage du prix">
                {PRICE_MODES.map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    role="radio"
                    aria-checked={draft.priceMode === m.key}
                    className={`bn-mode ${draft.priceMode === m.key ? 'is-on' : ''}`}
                    onClick={() => set('priceMode', m.key)}
                  >
                    <i className={`bi ${m.icon}`} />
                    <strong>{m.label}</strong>
                    <small>{m.key === 'custom' ? '49 DH / votre unité' : [m.prefix, '49 DH', m.suffix].filter(Boolean).join(' ')}</small>
                  </button>
                ))}
              </div>
              {draft.priceMode === 'custom' && (
                <label className="bn-field">
                  <span className="bn-field-head">
                    Unité <small>affichée après « / »</small>
                    <Counter value={draft.priceUnit} max={LIMITS.priceUnit} />
                  </span>
                  <input className="optm-input" maxLength={LIMITS.priceUnit} placeholder="ex : 100 cartes, ml, mètre" value={draft.priceUnit} onChange={(e) => set('priceUnit', e.target.value)} />
                </label>
              )}
              <label className="bn-field">
                <span className="bn-field-head">
                  Précision <small>petite ligne sous le prix</small>
                  <Counter value={draft.priceNote} max={LIMITS.priceNote} />
                </span>
                <input
                  className="optm-input"
                  maxLength={LIMITS.priceNote}
                  placeholder={draft.priceMode === 'quantity' ? 'Par défaut : Prix dégressif selon la quantité' : 'ex : TTC, livraison comprise, dès 50 pièces'}
                  value={draft.priceNote}
                  onChange={(e) => set('priceNote', e.target.value)}
                />
              </label>
            </div>
          </section>

          {/* 3. Image de fond */}
          <section className="optm-section">
            <div className="optm-label-row">
              <div className="optm-label">
                <span className="optm-step">3</span> Image de fond <span className="cat-optional">facultative</span>
              </div>
              <span className="pfm-hint-inline">Sans image, le fond actuel (bleu nuit et halos colorés) est gardé.</span>
            </div>
            {draft.image ? (
              <>
                <div className="cat-image bn-image">
                  <img src={fileUrl(draft.image)} alt="Image de fond de la bannière" />
                  <div className="cat-image-actions">
                    <label className="espace-btn espace-btn-ghost">
                      {uploading ? <Spinner size="sm" /> : <i className="bi bi-arrow-repeat" />} Remplacer
                      <input type="file" hidden accept="image/png,image/jpeg,image/webp" onChange={(e) => onImage(e.target.files)} />
                    </label>
                    <button type="button" className="espace-btn espace-btn-ghost cat-image-remove" onClick={() => set('image', '')}>
                      <i className="bi bi-trash3" /> Retirer
                    </button>
                  </div>
                </div>
                <label className="bn-overlay">
                  <span>
                    <i className="bi bi-circle-half" /> Assombrir l’image
                    <strong>{draft.overlay} %</strong>
                  </span>
                  <input type="range" min={0} max={90} step={5} value={draft.overlay} onChange={(e) => set('overlay', Number(e.target.value))} />
                  <small>Plus l’image est claire ou chargée, plus il faut l’assombrir pour que le texte reste lisible.</small>
                </label>
              </>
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
                <span>{uploading ? 'Envoi…' : 'Ajouter une image de fond'}</span>
                <small>ou glissez-la ici · format paysage, 1600 px de large conseillés</small>
                <input type="file" hidden accept="image/png,image/jpeg,image/webp" onChange={(e) => onImage(e.target.files)} />
              </label>
            )}
          </section>

          {/* 4. Publication */}
          <section className="optm-section">
            <div className="optm-label">
              <span className="optm-step">4</span> Publication
            </div>
            <div className="cat-publish">
              <button type="button" role="switch" aria-checked={draft.active} className={`cat-visibility ${draft.active ? 'is-on' : ''}`} onClick={() => set('active', !draft.active)}>
                <span className="cat-switch" />
                <span className="cat-visibility-text">
                  <strong>{draft.active ? 'Affichée sur l’accueil' : 'Masquée'}</strong>
                  <small>{draft.active ? 'Plusieurs bannières actives défilent toutes les 7 secondes.' : 'Conservée ici, invisible pour les visiteurs.'}</small>
                </span>
              </button>
              <label className="cat-order">
                <span>Position</span>
                <input type="number" min={0} value={draft.order} onChange={(e) => set('order', Number(e.target.value))} />
              </label>
            </div>
          </section>
        </Modal.Body>

        <div className="optm-foot">
          <span className="optm-foot-info">
            <i className="bi bi-cloud-check" /> Enregistrée dans <code>banners</code> · image en base64
          </span>
          <div className="d-flex gap-2">
            <button type="button" className="espace-btn espace-btn-ghost" onClick={onClose}>
              Annuler
            </button>
            <button type="submit" className="espace-btn espace-btn-primary" disabled={saving || uploading}>
              {saving ? <Spinner size="sm" /> : <i className="bi bi-check2" />}
              {banner ? 'Enregistrer' : 'Créer la bannière'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
