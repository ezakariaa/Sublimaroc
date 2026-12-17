import { Fragment, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Modal, Spinner } from 'react-bootstrap';
import IconPicker from '../../components/IconPicker';
import ProductImage from '../../components/ProductImage';
import OptionValueImages from './OptionValueImages';
import { api, fileUrl } from '../../lib/api';
import { slugPreview } from '../../lib/categoryPresets';
import { formatPrice } from '../../lib/format';
import { useFetch } from '../../lib/hooks';
import { suggestIcon } from '../../lib/optionIcons';
import { productKind, type Category, type OptionSet, type Product, type ProductKind, type ProductOption, type QuantityTier, type Subcategory } from '../../lib/types';

type Draft = Omit<Product, 'id' | 'createdAt' | 'updatedAt'>;

const EMPTY: Draft = {
  name: '',
  slug: '',
  shortDescription: '',
  description: '',
  categoryId: '',
  subcategoryId: '',
  kind: 'print',
  images: [],
  basePrice: 0,
  compareAtPrice: undefined,
  options: [],
  quantityTiers: [],
  minQty: 1,
  personalization: { text: false, image: false },
  productionDays: '',
  tags: [],
  featured: false,
  active: true,
};

export const KINDS: { key: ProductKind; title: string; text: string; icon: string }[] = [
  { key: 'shop', title: 'Produit boutique', text: 'Prêt à vendre : déjà fabriqué ou déjà personnalisé.', icon: 'bi-bag-check' },
  { key: 'print', title: 'Produit à imprimer', text: 'Le client envoie son texte ou son visuel.', icon: 'bi-printer' },
];

const SHORT_MAX = 90;

interface Props {
  product: Product | null;
  categories: Category[];
  /** Type proposé pour un nouveau produit (selon la carte d'où l'on vient) */
  defaultKind: ProductKind;
  onClose: () => void;
  onSaved: () => void;
}

/** Fenêtre d'ajout / de modification d'un produit (boutique ou à imprimer) */
export default function ProductFormModal({ product, categories, defaultKind, onClose, onSaved }: Props) {
  const [draft, setDraft] = useState<Draft>(() => {
    if (!product)
      return {
        ...EMPTY,
        kind: defaultKind,
        categoryId: '',
        // Un produit à imprimer attend en général le texte ou le visuel du client
        personalization: defaultKind === 'print' ? { text: true, image: true } : { text: false, image: false },
      };
    const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = product;
    return { ...EMPTY, ...rest, kind: productKind(product) };
  });
  const [slugTouched, setSlugTouched] = useState(Boolean(product));
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tagInput, setTagInput] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [dragOver, setDragOver] = useState(false);
  /** valeur d'option dont les photos sont ouvertes (« option-valeur ») */
  const [openImgs, setOpenImgs] = useState<string | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const { data: allSubs } = useFetch<Subcategory[]>('/subcategories?all=1');
  const subsOfCategory = (allSubs ?? []).filter((s) => s.categoryId === draft.categoryId).sort((a, b) => a.order - b.order);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const isPrint = draft.kind === 'print';
  const slug = slugTouched ? slugPreview(draft.slug) : slugPreview(draft.name);

  // ---- Bibliothèque d'options (Admin → Options)
  const [library, setLibrary] = useState<OptionSet[]>([]);
  useEffect(() => {
    api.get<OptionSet[]>('/options').then(setLibrary).catch(() => setLibrary([]));
  }, []);

  /** Copie une option de la bibliothèque dans le produit (les suppléments de prix restent propres au produit) */
  const addFromLibrary = (id: string) => {
    const lib = library.find((o) => o.id === id);
    if (!lib) return;
    const copy: ProductOption = {
      name: lib.name,
      type: lib.type,
      values: lib.values.map((v) => (lib.type === 'color' ? { label: v.label, hex: v.hex, priceDelta: 0 } : { label: v.label, icon: v.icon, priceDelta: 0 })),
    };
    setDraft((d) => {
      const i = d.options.findIndex((o) => o.name.trim().toLowerCase() === lib.name.toLowerCase());
      if (i === -1) return { ...d, options: [...d.options, copy] };
      // Option déjà présente : on garde ses prix et on ajoute seulement les valeurs manquantes
      const current = d.options[i];
      const known = new Set(current.values.map((v) => v.label.toLowerCase()));
      const extra = copy.values.filter((v) => !known.has(v.label.toLowerCase()));
      return { ...d, options: d.options.map((o, j) => (j === i ? { ...o, values: [...o.values, ...extra] } : o)) };
    });
  };
  const usedOptionNames = new Set(draft.options.map((o) => o.name.trim().toLowerCase()));

  // ---- Options
  const setOption = (i: number, patch: Partial<ProductOption>) => set('options', draft.options.map((o, j) => (j === i ? { ...o, ...patch } : o)));
  const setOptionValue = (i: number, k: number, patch: Partial<ProductOption['values'][number]>) =>
    setOption(i, { values: draft.options[i].values.map((x, y) => (y === k ? { ...x, ...patch } : x)) });
  const addOption = () => set('options', [...draft.options, { name: '', type: 'select', values: [{ label: '', priceDelta: 0 }] }]);

  // ---- Paliers
  const setTier = (i: number, patch: Partial<QuantityTier>) => set('quantityTiers', draft.quantityTiers.map((t, j) => (j === i ? { ...t, ...patch } : t)));
  const addTier = () => {
    const last = draft.quantityTiers[draft.quantityTiers.length - 1];
    const min = last ? last.min * 2 : Math.max(10, draft.minQty * 5);
    const price = Math.round((last ? last.price : draft.basePrice) * 0.9 * 100) / 100;
    set('quantityTiers', [...draft.quantityTiers, { min, price }]);
  };

  // ---- Mots-clés
  const addTags = () => {
    const fresh = tagInput
      .split(',')
      .map((t) => t.trim())
      .filter((t) => t && !draft.tags.some((x) => x.toLowerCase() === t.toLowerCase()));
    if (fresh.length) set('tags', [...draft.tags, ...fresh]);
    setTagInput('');
  };
  const onTagKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addTags();
    } else if (e.key === 'Backspace' && !tagInput && draft.tags.length) {
      set('tags', draft.tags.slice(0, -1));
    }
  };

  // ---- Photos
  const onImages = async (files: FileList | null) => {
    const list = Array.from(files ?? []).filter((f) => f.type.startsWith('image/'));
    if (!list.length) return;
    setUploading(true);
    setError(null);
    try {
      const uploaded = await Promise.all(list.map((f) => api.upload(f, 'products')));
      setDraft((d) => ({ ...d, images: [...d.images, ...uploaded.map((u) => u.url)] }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setUploading(false);
    }
  };
  const addUrl = () => {
    const v = urlInput.trim();
    if (v && !draft.images.includes(v)) set('images', [...draft.images, v]);
    setUrlInput('');
  };
  const makeMain = (i: number) => set('images', [draft.images[i], ...draft.images.filter((_, j) => j !== i)]);

  // ---- Enregistrement
  const fail = (msg: string) => {
    setError(msg);
    bodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (draft.name.trim().length < 2) return fail('Donnez un nom au produit.');
    if (!draft.categoryId) return fail('Choisissez une catégorie.');
    if (!(draft.basePrice > 0)) return fail('Indiquez un prix supérieur à 0 DH.');
    setSaving(true);
    setError(null);
    const payload = {
      ...draft,
      name: draft.name.trim(),
      slug,
      compareAtPrice: draft.compareAtPrice || undefined,
      quantityTiers: [...draft.quantityTiers].sort((a, b) => a.min - b.min),
      options: draft.options
        .filter((o) => o.name.trim())
        .map((o) => ({ ...o, name: o.name.trim(), values: o.values.filter((v) => v.label.trim()) }))
        .filter((o) => o.values.length),
    };
    try {
      if (product) await api.put(`/products/${product.id}`, payload);
      else await api.post('/products', payload);
      onSaved();
    } catch (err) {
      fail((err as Error).message);
      setSaving(false);
    }
  };

  // ---- Aperçu
  const category = categories.find((c) => c.id === draft.categoryId);
  const fromPrice = Math.min(draft.basePrice || 0, ...draft.quantityTiers.map((t) => t.price).filter((p) => p > 0));
  const discount = draft.compareAtPrice && draft.basePrice > 0 && draft.compareAtPrice > draft.basePrice ? Math.round((1 - draft.basePrice / draft.compareAtPrice) * 100) : 0;
  const checks = [
    { ok: draft.name.trim().length >= 2, label: 'Nom' },
    { ok: Boolean(draft.categoryId), label: 'Catégorie' },
    { ok: draft.basePrice > 0, label: 'Prix' },
    { ok: draft.images.length > 0, label: 'Photo' },
    { ok: Boolean(draft.shortDescription?.trim() && draft.description.trim()), label: 'Descriptions' },
    ...(isPrint ? [{ ok: draft.personalization.text || draft.personalization.image || draft.options.length > 0, label: 'Personnalisation' }] : []),
  ];
  const score = checks.filter((c) => c.ok).length;

  return (
    <Modal show onHide={onClose} centered scrollable size="xl" backdrop="static" dialogClassName="pfm-dialog" contentClassName="optm-content">
      <form onSubmit={onSubmit} className="option-modal-form" noValidate>
        {/* En-tête */}
        <div className={`optm-head pfm-head kind-${draft.kind}`}>
          <span className="optm-head-icon pfm-head-icon">
            <i className={`bi ${isPrint ? 'bi-printer' : 'bi-bag-check'}`} />
          </span>
          <div className="optm-head-text">
            <span className="optm-eyebrow">
              {product ? 'Modifier' : 'Nouveau'} · {isPrint ? 'Produit à imprimer' : 'Produit boutique'}
            </span>
            <h2>{draft.name.trim() || 'Sans nom'}</h2>
          </div>
          <button type="button" className="optm-close" onClick={onClose} aria-label="Fermer">
            <i className="bi bi-x-lg" />
          </button>
        </div>

        <Modal.Body className="pfm-body" ref={bodyRef}>
          <div className="pfm-layout">
            <div className="pfm-main">
              {error && (
                <div className="optm-error" role="alert">
                  <i className="bi bi-exclamation-circle" />
                  {error}
                </div>
              )}

              {/* 1. Type */}
              <section className="pfm-card">
                <h3 className="optm-label">
                  <span className="optm-step">1</span> Type de produit
                </h3>
                <div className="kind-switch" role="radiogroup" aria-label="Type de produit">
                  {KINDS.map((k) => (
                    <button
                      key={k.key}
                      type="button"
                      role="radio"
                      aria-checked={draft.kind === k.key}
                      aria-label={k.title}
                      className={`kind-option kind-${k.key} ${draft.kind === k.key ? 'active' : ''}`}
                      onClick={() => set('kind', k.key)}
                    >
                      <span className="kind-option-icon">
                        <i className={`bi ${k.icon}`} />
                      </span>
                      <span className="kind-option-text">
                        <strong>{k.title}</strong>
                        <small>{k.text}</small>
                      </span>
                    </button>
                  ))}
                </div>
              </section>

              {/* 2. Informations */}
              <section className="pfm-card">
                <h3 className="optm-label">
                  <span className="optm-step">2</span> Informations
                </h3>
                <div className="pfm-field">
                  <label htmlFor="p-name">Nom du produit *</label>
                  <input
                    id="p-name"
                    className="optm-input optm-input-lg"
                    autoFocus={!product}
                    maxLength={90}
                    placeholder={isPrint ? 'ex : Cartes de visite 350 g' : 'ex : Coffret cadeau « Meilleure Maman »'}
                    value={draft.name}
                    onChange={(e) => set('name', e.target.value)}
                  />
                  <div className="cat-slug">
                    <i className="bi bi-link-45deg" />
                    <span className="cat-slug-base">/produit/</span>
                    <input
                      aria-label="Lien du produit"
                      value={slug}
                      placeholder="lien-automatique"
                      onChange={(e) => {
                        setSlugTouched(true);
                        set('slug', e.target.value);
                      }}
                    />
                    {slugTouched && !product && (
                      <button
                        type="button"
                        className="optm-link"
                        onClick={() => {
                          setSlugTouched(false);
                          set('slug', '');
                        }}
                      >
                        Auto
                      </button>
                    )}
                  </div>
                </div>

                <div className="pfm-grid-2">
                  <div className="pfm-field">
                    <label htmlFor="p-cat">Catégorie *</label>
                    <select
                      id="p-cat"
                      className="optm-input pfm-select"
                      value={draft.categoryId}
                      onChange={(e) => setDraft((d) => ({ ...d, categoryId: e.target.value, subcategoryId: '' }))}
                    >
                      <option value="">Choisir une catégorie…</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="pfm-field">
                    <label htmlFor="p-sub">Sous-catégorie</label>
                    <select
                      id="p-sub"
                      className="optm-input pfm-select"
                      value={draft.subcategoryId ?? ''}
                      onChange={(e) => set('subcategoryId', e.target.value)}
                      disabled={!draft.categoryId || !subsOfCategory.length}
                    >
                      <option value="">
                        {!draft.categoryId ? 'Choisissez d’abord la catégorie' : subsOfCategory.length ? 'Aucune (« Autres produits »)' : 'Aucune sous-catégorie créée'}
                      </option>
                      {subsOfCategory.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                          {s.active ? '' : ' (masquée)'}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="pfm-grid-2">
                  <div className="pfm-field">
                    <label htmlFor="p-delay">{isPrint ? 'Délai de production' : 'Délai de préparation'}</label>
                    <div className="pfm-affix">
                      <i className="bi bi-clock" />
                      <input id="p-delay" placeholder="ex : 2 à 4 jours" value={draft.productionDays ?? ''} onChange={(e) => set('productionDays', e.target.value)} />
                    </div>
                  </div>
                </div>

                <div className="pfm-field">
                  <div className="pfm-label-row">
                    <label htmlFor="p-short">Accroche courte</label>
                    <span className={`cat-counter ${(draft.shortDescription?.length ?? 0) > SHORT_MAX - 15 ? 'is-warn' : ''}`}>
                      {draft.shortDescription?.length ?? 0}/{SHORT_MAX}
                    </span>
                  </div>
                  <input
                    id="p-short"
                    className="optm-input"
                    maxLength={SHORT_MAX}
                    placeholder="Une phrase affichée sous le nom, sur la carte produit."
                    value={draft.shortDescription ?? ''}
                    onChange={(e) => set('shortDescription', e.target.value)}
                  />
                </div>

                <div className="pfm-field">
                  <label htmlFor="p-desc">Description détaillée</label>
                  <textarea
                    id="p-desc"
                    className="optm-input"
                    rows={4}
                    placeholder={isPrint ? 'Format, papier ou matière, finitions, fichier à fournir…' : 'Contenu, dimensions, matière, conseils…'}
                    value={draft.description}
                    onChange={(e) => set('description', e.target.value)}
                  />
                </div>

                <div className="pfm-field">
                  <label htmlFor="p-tags">Mots-clés (recherche)</label>
                  <div className="pfm-tags" onClick={() => document.getElementById('p-tags')?.focus()}>
                    {draft.tags.map((t) => (
                      <span key={t} className="pfm-tag">
                        {t}
                        <button type="button" onClick={() => set('tags', draft.tags.filter((x) => x !== t))} aria-label={`Retirer ${t}`}>
                          <i className="bi bi-x" />
                        </button>
                      </span>
                    ))}
                    <input
                      id="p-tags"
                      placeholder={draft.tags.length ? '' : 'ex : mariage, entreprise… puis Entrée'}
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={onTagKey}
                      onBlur={addTags}
                    />
                  </div>
                </div>
              </section>

              {/* 3. Photos */}
              <section className="pfm-card">
                <div className="optm-label-row">
                  <h3 className="optm-label">
                    <span className="optm-step">3</span> Photos
                    <span className="optm-count">{draft.images.length}</span>
                  </h3>
                  <span className="pfm-hint-inline">La première photo est la photo principale.</span>
                </div>
                <div className="pfm-photos">
                  {draft.images.map((img, i) => (
                    <figure key={img} className={`pfm-photo ${i === 0 ? 'is-main' : ''}`}>
                      <img src={fileUrl(img)} alt="" />
                      {i === 0 && <span className="pfm-photo-badge">Principale</span>}
                      <div className="pfm-photo-actions">
                        {i > 0 && (
                          <button type="button" onClick={() => makeMain(i)} title="Définir comme principale" aria-label="Définir comme photo principale">
                            <i className="bi bi-star" />
                          </button>
                        )}
                        <button type="button" className="is-danger" onClick={() => set('images', draft.images.filter((_, j) => j !== i))} title="Retirer" aria-label="Retirer la photo">
                          <i className="bi bi-trash3" />
                        </button>
                      </div>
                    </figure>
                  ))}
                  <label
                    className={`pfm-drop ${dragOver ? 'is-over' : ''}`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOver(true);
                    }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragOver(false);
                      onImages(e.dataTransfer.files);
                    }}
                  >
                    {uploading ? <Spinner size="sm" /> : <i className="bi bi-cloud-arrow-up" />}
                    <span>{uploading ? 'Envoi…' : 'Ajouter des photos'}</span>
                    <small>ou glissez-les ici</small>
                    <input type="file" hidden multiple accept="image/*" onChange={(e) => onImages(e.target.files)} />
                  </label>
                </div>
                <div className="pfm-affix">
                  <i className="bi bi-link-45deg" />
                  <input
                    placeholder="…ou collez l’adresse d’une image"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addUrl();
                      }
                    }}
                    aria-label="Adresse d’une image"
                  />
                  {urlInput.trim() && (
                    <button type="button" className="optm-link" onClick={addUrl}>
                      Ajouter
                    </button>
                  )}
                </div>
              </section>

              {/* 4. Prix */}
              <section className="pfm-card">
                <h3 className="optm-label">
                  <span className="optm-step">4</span> Prix et quantités
                </h3>
                <div className="pfm-grid-3">
                  <div className="pfm-field">
                    <label htmlFor="p-price">Prix unitaire *</label>
                    <div className="pfm-affix pfm-money">
                      <input id="p-price" type="number" step="0.01" min={0} value={draft.basePrice || ''} placeholder="0" onChange={(e) => set('basePrice', Number(e.target.value))} />
                      <span>DH</span>
                    </div>
                  </div>
                  <div className="pfm-field">
                    <label htmlFor="p-compare">
                      Prix barré {discount > 0 && <span className="pfm-discount">−{discount} %</span>}
                    </label>
                    <div className="pfm-affix pfm-money">
                      <input
                        id="p-compare"
                        type="number"
                        step="0.01"
                        min={0}
                        placeholder="facultatif"
                        value={draft.compareAtPrice ?? ''}
                        onChange={(e) => set('compareAtPrice', e.target.value ? Number(e.target.value) : undefined)}
                      />
                      <span>DH</span>
                    </div>
                  </div>
                  <div className="pfm-field">
                    <label htmlFor="p-min">Quantité minimale</label>
                    <div className="pfm-affix pfm-money">
                      <input id="p-min" type="number" min={1} value={draft.minQty} onChange={(e) => set('minQty', Number(e.target.value) || 1)} />
                      <span>pièce{draft.minQty > 1 ? 's' : ''}</span>
                    </div>
                  </div>
                </div>

                <div className="pfm-sub">
                  <div className="pfm-sub-head">
                    <div>
                      <strong>Prix dégressifs</strong>
                      <small>Le prix unitaire baisse à partir d’une certaine quantité.</small>
                    </div>
                    <button type="button" className="optm-link" onClick={addTier}>
                      <i className="bi bi-plus-lg" /> Palier
                    </button>
                  </div>
                  {draft.quantityTiers.length > 0 && (
                    <div className="pfm-tiers">
                      {draft.quantityTiers.map((t, i) => {
                        const off = draft.basePrice > 0 && t.price < draft.basePrice ? Math.round((1 - t.price / draft.basePrice) * 100) : 0;
                        return (
                          <div key={i} className="pfm-tier">
                            <span className="pfm-tier-label">Dès</span>
                            <div className="pfm-affix pfm-money pfm-tier-input">
                              <input type="number" min={1} value={t.min} onChange={(e) => setTier(i, { min: Number(e.target.value) })} aria-label="Quantité" />
                              <span>pcs</span>
                            </div>
                            <i className="bi bi-arrow-right text-muted" />
                            <div className="pfm-affix pfm-money pfm-tier-input">
                              <input type="number" step="0.01" min={0} value={t.price} onChange={(e) => setTier(i, { price: Number(e.target.value) })} aria-label="Prix unitaire" />
                              <span>DH/u</span>
                            </div>
                            {off > 0 ? <span className="pfm-discount">−{off} %</span> : <span />}
                            <button
                              type="button"
                              className="pfm-icon-btn is-danger"
                              onClick={() => set('quantityTiers', draft.quantityTiers.filter((_, j) => j !== i))}
                              aria-label="Retirer le palier"
                            >
                              <i className="bi bi-trash3" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </section>

              {/* 5. Options */}
              <section className="pfm-card">
                <div className="optm-label-row">
                  <h3 className="optm-label">
                    <span className="optm-step">5</span> Options
                    <span className="optm-count">{draft.options.length}</span>
                  </h3>
                  <div className="d-flex gap-2 flex-wrap">
                    {library.length > 0 && (
                      <select className="opt-select pfm-lib" value="" onChange={(e) => addFromLibrary(e.target.value)} aria-label="Ajouter depuis la bibliothèque">
                        <option value="">+ Depuis la bibliothèque…</option>
                        {library.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.name} ({o.values.length}){usedOptionNames.has(o.name.toLowerCase()) ? ' ✓' : ''}
                          </option>
                        ))}
                      </select>
                    )}
                    <button type="button" className="optm-link" onClick={addOption}>
                      <i className="bi bi-plus-lg" /> Option personnalisée
                    </button>
                  </div>
                </div>

                {draft.options.length === 0 ? (
                  <div className="optm-empty">
                    <i className="bi bi-sliders" />
                    Aucune option : taille, couleur, finition, format…
                  </div>
                ) : (
                  <div className="pfm-options">
                    {draft.options.map((opt, i) => {
                      const isColor = opt.type === 'color';
                      return (
                        <div key={i} className="pfm-option">
                          <div className="pfm-option-head">
                            <span className={`opt-type-icon ${isColor ? 'is-color' : ''}`}>
                              <i className={`bi ${isColor ? 'bi-palette' : 'bi-ui-radios-grid'}`} />
                            </span>
                            <input className="pfm-option-name" placeholder="Nom (ex : Taille)" value={opt.name} onChange={(e) => setOption(i, { name: e.target.value })} aria-label="Nom de l’option" />
                            <div className="opt-filters pfm-seg">
                              <button type="button" className={!isColor ? 'active' : ''} onClick={() => setOption(i, { type: 'select' })}>
                                Boutons
                              </button>
                              <button type="button" className={isColor ? 'active' : ''} onClick={() => setOption(i, { type: 'color' })}>
                                Couleurs
                              </button>
                            </div>
                            <button type="button" className="pfm-icon-btn is-danger" onClick={() => set('options', draft.options.filter((_, j) => j !== i))} aria-label={`Supprimer l’option ${opt.name}`}>
                              <i className="bi bi-trash3" />
                            </button>
                          </div>
                          <div className="pfm-values">
                            {opt.values.map((v, k) => (
                              <Fragment key={k}>
                              <div className="pfm-value">
                                {isColor ? (
                                  <label className="optm-color optm-color-sm" title="Changer la couleur">
                                    <input type="color" value={v.hex ?? '#cccccc'} onChange={(e) => setOptionValue(i, k, { hex: e.target.value })} aria-label={`Couleur de ${v.label}`} />
                                    <span style={{ background: v.hex ?? '#cccccc' }} />
                                  </label>
                                ) : (
                                  <IconPicker size="sm" value={v.icon} suggestion={suggestIcon(v.label)} label={v.label || 'valeur'} onChange={(icon) => setOptionValue(i, k, { icon })} />
                                )}
                                <input className="pfm-value-label" placeholder="Valeur (ex : XL)" value={v.label} onChange={(e) => setOptionValue(i, k, { label: e.target.value })} aria-label="Valeur" />
                                <div className="pfm-affix pfm-money pfm-delta">
                                  <span>+</span>
                                  <input type="number" step="0.01" value={v.priceDelta ?? 0} onChange={(e) => setOptionValue(i, k, { priceDelta: Number(e.target.value) })} aria-label={`Supplément ${v.label}`} />
                                  <span>DH</span>
                                </div>
                                <button
                                  type="button"
                                  className={`pfm-vimg-btn ${v.images?.length ? 'has-images' : ''} ${openImgs === `${i}-${k}` ? 'active' : ''}`}
                                  onClick={() => setOpenImgs(openImgs === `${i}-${k}` ? null : `${i}-${k}`)}
                                  title="Photos de cette valeur"
                                  aria-label={`Photos de ${v.label || 'la valeur'}`}
                                  aria-expanded={openImgs === `${i}-${k}`}
                                >
                                  {v.images?.length ? <img src={fileUrl(v.images[0])} alt="" /> : <i className="bi bi-image" />}
                                  {(v.images?.length ?? 0) > 1 && <span>{v.images!.length}</span>}
                                </button>
                                <button type="button" className="pfm-icon-btn" onClick={() => setOption(i, { values: opt.values.filter((_, y) => y !== k) })} aria-label={`Retirer ${v.label}`}>
                                  <i className="bi bi-x-lg" />
                                </button>
                              </div>
                              {openImgs === `${i}-${k}` && (
                                <OptionValueImages
                                  label={v.label}
                                  images={v.images ?? []}
                                  productImages={draft.images}
                                  onChange={(images) => setOptionValue(i, k, { images: images.length ? images : undefined })}
                                  onError={setError}
                                />
                              )}
                              </Fragment>
                            ))}
                            <button type="button" className="pfm-add-value" onClick={() => setOption(i, { values: [...opt.values, { label: '', priceDelta: 0 }] })}>
                              <i className="bi bi-plus" /> Ajouter une valeur
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* 6. Personnalisation */}
              <section className="pfm-card">
                <h3 className="optm-label">
                  <span className="optm-step">6</span> {isPrint ? 'Ce que le client fournit' : 'Personnalisation (facultatif)'}
                </h3>
                <div className="pfm-grid-2">
                  {[
                    { key: 'text' as const, icon: 'bi-fonts', title: 'Texte à imprimer', text: 'Prénom, slogan, date…' },
                    { key: 'image' as const, icon: 'bi-image', title: 'Visuel ou logo', text: 'Le client envoie son fichier.' },
                  ].map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      role="switch"
                      aria-checked={draft.personalization[p.key]}
                      aria-label={p.title}
                      className={`cat-visibility pfm-perso ${draft.personalization[p.key] ? 'is-on' : ''}`}
                      onClick={() => set('personalization', { ...draft.personalization, [p.key]: !draft.personalization[p.key] })}
                    >
                      <span className="pfm-perso-icon">
                        <i className={`bi ${p.icon}`} />
                      </span>
                      <span className="cat-visibility-text">
                        <strong>{p.title}</strong>
                        <small>{p.text}</small>
                      </span>
                      <span className="cat-switch" />
                    </button>
                  ))}
                </div>
                {draft.personalization.text && (
                  <div className="pfm-field">
                    <label htmlFor="p-textlabel">Libellé du champ texte</label>
                    <input
                      id="p-textlabel"
                      className="optm-input"
                      placeholder="ex : Prénom à imprimer"
                      value={draft.personalization.textLabel ?? ''}
                      onChange={(e) => set('personalization', { ...draft.personalization, textLabel: e.target.value })}
                    />
                  </div>
                )}
              </section>
            </div>

            {/* Colonne d'aperçu */}
            <aside className="pfm-aside">
              <div className="pfm-preview-title">
                <i className="bi bi-eye" /> Aperçu en boutique
              </div>
              <div className="pfm-preview">
                <div className="pfm-preview-img">
                  {draft.images[0] ? (
                    <img src={fileUrl(draft.images[0])} alt="" />
                  ) : (
                    <ProductImage name={draft.name || 'Produit'} categoryId={draft.categoryId} showName={false} />
                  )}
                  {discount > 0 && <span className="pfm-preview-badge">−{discount} %</span>}
                  <span className={`pfm-preview-kind kind-${draft.kind}`}>
                    <i className={`bi ${isPrint ? 'bi-printer' : 'bi-bag-check'}`} />
                  </span>
                </div>
                <div className="pfm-preview-body">
                  <small className="pfm-preview-cat">{category?.name ?? 'Catégorie'}</small>
                  <strong>{draft.name.trim() || 'Nom du produit'}</strong>
                  <p>{draft.shortDescription?.trim() || 'Accroche courte du produit.'}</p>
                  <div className="pfm-preview-price">
                    {draft.quantityTiers.length > 0 && <small>dès </small>}
                    <span>{formatPrice(fromPrice || 0)}</span>
                    {draft.compareAtPrice ? <s>{formatPrice(draft.compareAtPrice)}</s> : null}
                  </div>
                  <div className="pfm-preview-chips">
                    {draft.options.filter((o) => o.name.trim()).map((o) => (
                      <span key={o.name}>{o.name}</span>
                    ))}
                    {draft.personalization.text && <span>Texte</span>}
                    {draft.personalization.image && <span>Visuel</span>}
                    {draft.productionDays?.trim() && (
                      <span>
                        <i className="bi bi-clock" /> {draft.productionDays}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="pfm-publish">
                <button type="button" role="switch" aria-checked={draft.active} aria-label="En ligne" className={`pfm-toggle ${draft.active ? 'is-on' : ''}`} onClick={() => set('active', !draft.active)}>
                  <span className="cat-switch" />
                  <span>
                    <strong>{draft.active ? 'En ligne' : 'Masqué'}</strong>
                    <small>{draft.active ? 'Visible par les clients' : 'Invisible pour les clients'}</small>
                  </span>
                </button>
                <button
                  type="button"
                  role="switch"
                  aria-checked={draft.featured}
                  aria-label="Mis en avant"
                  className={`pfm-toggle is-star ${draft.featured ? 'is-on' : ''}`}
                  onClick={() => set('featured', !draft.featured)}
                >
                  <span className="cat-switch" />
                  <span>
                    <strong>Mis en avant</strong>
                    <small>Affiché sur l’accueil</small>
                  </span>
                </button>
              </div>

              <div className="pfm-checklist">
                <div className="pfm-checklist-head">
                  <span>Fiche complète</span>
                  <strong>
                    {score}/{checks.length}
                  </strong>
                </div>
                <div className="pfm-progress">
                  <span style={{ width: `${(score / checks.length) * 100}%` }} />
                </div>
                <ul>
                  {checks.map((c) => (
                    <li key={c.label} className={c.ok ? 'is-ok' : ''}>
                      <i className={`bi ${c.ok ? 'bi-check-circle-fill' : 'bi-circle'}`} /> {c.label}
                    </li>
                  ))}
                </ul>
              </div>
            </aside>
          </div>
        </Modal.Body>

        <div className="optm-foot">
          <span className="optm-foot-info">
            <i className="bi bi-cloud-check" /> Enregistré dans la collection <code>products</code>
          </span>
          <div className="d-flex gap-2">
            <button type="button" className="espace-btn espace-btn-ghost" onClick={onClose}>
              Annuler
            </button>
            <button type="submit" className="espace-btn espace-btn-primary" disabled={saving || uploading}>
              {saving ? <Spinner size="sm" /> : <i className="bi bi-check2" />}
              {product ? 'Enregistrer' : 'Créer le produit'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
