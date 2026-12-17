import { useMemo, useState, type FormEvent } from 'react';
import { Modal, Spinner } from 'react-bootstrap';
import { api } from '../../lib/api';
import { formatPrice } from '../../lib/format';
import { useFetch } from '../../lib/hooks';
import { productKind, type Category, type Product, type Purchase, type PurchaseItemType, type PurchasePayment, type Subcategory, type Supplier } from '../../lib/types';
import { emptySupplier, SupplierFields, type SupplierDraft } from './SupplierFormModal';

export const UNITS = ['pièce', 'paquet', 'carton', 'boîte', 'ramette', 'rouleau', 'feuille', 'mètre', 'm²', 'kg', 'litre', 'lot'];
export const PAYMENT_METHODS = ['Espèces', 'Virement', 'Chèque', 'Carte bancaire', 'Effet / traite'];
export const PAYMENTS: { key: PurchasePayment; label: string; icon: string }[] = [
  { key: 'paye', label: 'Payé', icon: 'bi-check-circle' },
  { key: 'partiel', label: 'Partiel', icon: 'bi-pie-chart' },
  { key: 'a-payer', label: 'À payer', icon: 'bi-hourglass-split' },
];

interface Line {
  key: number;
  type: PurchaseItemType;
  label: string;
  /** produit du catalogue (articles de type produit) */
  productId: string;
  /** filtre de la liste des produits */
  subcategoryId: string;
  /** variante achetée : option → valeur */
  options: Record<string, string>;
  unit: string;
  quantity: string;
  unitPrice: string;
}

const today = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const num = (v: string) => {
  const n = Number(v.replace(',', '.').replace(/\s/g, ''));
  return Number.isFinite(n) ? n : 0;
};
const round2 = (n: number) => Math.round(n * 100) / 100;
let lineSeq = 0;
const newLine = (type: PurchaseItemType = 'produit'): Line => ({
  key: ++lineSeq,
  type,
  label: '',
  productId: '',
  subcategoryId: '',
  options: {},
  unit: 'pièce',
  quantity: '1',
  unitPrice: '',
});
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' });

interface Props {
  /** null : nouvel achat */
  purchase: Purchase | null;
  suppliers: Supplier[];
  products: Product[];
  /** désignations déjà saisies dans les achats précédents (suggestions) */
  knownLabels: string[];
  onClose: () => void;
  onSaved: (message: string) => void;
}

/** Saisie d'un achat : fournisseur, un ou plusieurs articles (produits ou consommables), paiement */
export default function PurchaseFormModal({ purchase, suppliers, products, knownLabels, onClose, onSaved }: Props) {
  const [date, setDate] = useState(purchase?.date ?? today());
  const [supplierId, setSupplierId] = useState(purchase?.supplierId ?? '');
  const [newSupplier, setNewSupplier] = useState<SupplierDraft | null>(() => (!purchase && suppliers.length === 0 ? emptySupplier() : null));
  const [invoiceRef, setInvoiceRef] = useState(purchase?.invoiceRef ?? '');
  const [lines, setLines] = useState<Line[]>(() =>
    purchase
      ? purchase.items.map((i) => ({
          key: ++lineSeq,
          type: i.type,
          label: i.label,
          productId: i.productId ?? '',
          subcategoryId: i.subcategoryId ?? '',
          options: { ...(i.options ?? {}) },
          unit: i.unit,
          quantity: String(i.quantity),
          unitPrice: String(i.unitPrice),
        }))
      : [newLine()],
  );
  const [shipping, setShipping] = useState(purchase?.shipping ? String(purchase.shipping) : '');
  const [payment, setPayment] = useState<PurchasePayment>(purchase?.paymentStatus ?? 'paye');
  const [amountPaid, setAmountPaid] = useState(purchase?.paymentStatus === 'partiel' ? String(purchase.amountPaid) : '');
  const [method, setMethod] = useState(purchase?.paymentMethod ?? 'Espèces');
  const [notes, setNotes] = useState(purchase?.notes ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const { data: categoriesData } = useFetch<Category[]>('/categories?all=1');
  const { data: subcategoriesData } = useFetch<Subcategory[]>('/subcategories?all=1');
  const productById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  /** Produits proposés à l'impression : ce sont eux qu'on achète (plus ceux déjà présents dans l'achat) */
  const initialIds = useMemo(() => new Set((purchase?.items ?? []).map((i) => i.productId).filter(Boolean)), [purchase]);
  const catalog = useMemo(() => products.filter((p) => productKind(p) === 'print' || initialIds.has(p.id)).sort(byName), [products, initialIds]);
  /** Catégories → sous-catégories qui contiennent des produits à imprimer */
  const tree = useMemo(() => {
    const cats = [...(categoriesData ?? [])].sort(byName);
    const subs = [...(subcategoriesData ?? [])].sort(byName);
    return cats
      .map((c) => ({
        category: c,
        subs: subs.filter((sc) => sc.categoryId === c.id && catalog.some((p) => p.subcategoryId === sc.id)),
        products: catalog.filter((p) => p.categoryId === c.id),
      }))
      .filter((g) => g.products.length);
  }, [categoriesData, subcategoriesData, catalog]);
  const subName = useMemo(() => new Map((subcategoriesData ?? []).map((sc) => [sc.id, sc.name])), [subcategoriesData]);
  const suggestions = useMemo(() => [...new Set(knownLabels)].sort((a, b) => a.localeCompare(b, 'fr')), [knownLabels]);

  const lineTotal = (l: Line) => round2(num(l.quantity) * num(l.unitPrice));
  const subtotal = round2(lines.reduce((s, l) => s + lineTotal(l), 0));
  const total = round2(subtotal + num(shipping));
  const counts = {
    produit: lines.filter((l) => l.type === 'produit').length,
    consommable: lines.filter((l) => l.type === 'consommable').length,
  };

  const setLine = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const setType = (l: Line, type: PurchaseItemType) => {
    if (l.type === type) return;
    setLine(l.key, { type, productId: '', options: {}, label: l.productId ? '' : l.label });
  };
  const pickSubcategory = (l: Line, subcategoryId: string) => {
    const keep = !subcategoryId || productById.get(l.productId)?.subcategoryId === subcategoryId;
    setLine(l.key, keep ? { subcategoryId } : { subcategoryId, productId: '', label: '', options: {} });
  };
  const pickProduct = (l: Line, productId: string) => {
    const p = productById.get(productId);
    setLine(l.key, { productId, label: p?.name ?? '', subcategoryId: p?.subcategoryId ?? l.subcategoryId, options: {} });
  };
  const toggleOption = (l: Line, name: string, value: string) => {
    const options = { ...l.options };
    if (options[name] === value) delete options[name];
    else options[name] = value;
    setLine(l.key, { options });
  };
  const removeLine = (key: number) => setLines((ls) => (ls.length > 1 ? ls.filter((l) => l.key !== key) : ls));
  const duplicateLine = (l: Line) =>
    setLines((ls) => {
      const i = ls.findIndex((x) => x.key === l.key);
      const copy = { ...l, key: ++lineSeq };
      return [...ls.slice(0, i + 1), copy, ...ls.slice(i + 1)];
    });

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const filled = lines.filter((l) => l.label.trim() || l.productId || num(l.unitPrice) > 0);
    if (newSupplier ? newSupplier.name.trim().length < 2 : !supplierId) return setError('Choisissez un fournisseur ou créez-en un nouveau.');
    if (!filled.length) return setError('Ajoutez au moins un article avec sa désignation.');
    const noProduct = filled.findIndex((l) => l.type === 'produit' && !productById.has(l.productId));
    if (noProduct >= 0) return setError(`Article ${noProduct + 1} : choisissez la sous-catégorie et le produit dans le catalogue.`);
    const bad = filled.findIndex((l) => !l.label.trim() || num(l.quantity) <= 0);
    if (bad >= 0) return setError(`Article ${bad + 1} : indiquez la désignation et une quantité supérieure à 0.`);
    if (payment === 'partiel' && (num(amountPaid) <= 0 || num(amountPaid) >= total)) {
      return setError('Paiement partiel : le montant payé doit être supérieur à 0 et inférieur au total.');
    }

    setSaving(true);
    try {
      let sid = supplierId;
      if (newSupplier) {
        const created = await api.post<Supplier>('/suppliers', newSupplier);
        sid = created.id;
        setSupplierId(sid);
        setNewSupplier(null);
      }
      const body = {
        date,
        supplierId: sid,
        invoiceRef,
        items: filled.map((l) => ({
          type: l.type,
          label: l.label.trim(),
          ...(l.type === 'produit' ? { productId: l.productId, options: l.options } : {}),
          unit: l.unit,
          quantity: num(l.quantity),
          unitPrice: num(l.unitPrice),
        })),
        shipping: num(shipping),
        paymentStatus: payment,
        amountPaid: num(amountPaid),
        paymentMethod: payment === 'a-payer' ? '' : method,
        notes,
      };
      if (purchase) {
        await api.put(`/purchases/${purchase.id}`, body);
        onSaved(`Achat ${purchase.number} mis à jour.`);
      } else {
        const created = await api.post<Purchase>('/purchases', body);
        onSaved(`Achat ${created.number} enregistré : ${filled.length} article${filled.length > 1 ? 's' : ''}, ${formatPrice(created.total)}.`);
      }
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  };

  const supplier = suppliers.find((s) => s.id === supplierId);

  return (
    <Modal show onHide={onClose} centered scrollable size="xl" dialogClassName="optm-dialog pur-dialog" contentClassName="optm-content">
      <form onSubmit={onSubmit} className="option-modal-form" noValidate>
        <div className="optm-head">
          <span className="optm-head-icon pur-head-icon">
            <i className="bi bi-cart-plus" />
          </span>
          <div className="optm-head-text">
            <span className="optm-eyebrow">{purchase ? `Modifier l’achat ${purchase.number}` : 'Nouvel achat'}</span>
            <h2>{newSupplier?.name.trim() || supplier?.name || 'Produits & consommables'}</h2>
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

          {/* 1. Fournisseur */}
          <section className="optm-section">
            <div className="optm-label">
              <span className="optm-step">1</span> Fournisseur et facture
            </div>
            <div className="pur-top">
              <label className="pur-field is-supplier">
                <span>Fournisseur *</span>
                {newSupplier ? (
                  <div className="pur-new-supplier-chip">
                    <i className="bi bi-person-plus" /> Nouveau fournisseur
                    {suppliers.length > 0 && (
                      <button type="button" onClick={() => setNewSupplier(null)}>
                        Choisir un existant
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="pur-supplier-select">
                    <select className="optm-input" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                      <option value="">— Choisir un fournisseur —</option>
                      {suppliers.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                          {s.city ? ` · ${s.city}` : ''}
                        </option>
                      ))}
                    </select>
                    <button type="button" className="pur-add-supplier" onClick={() => setNewSupplier(emptySupplier())}>
                      <i className="bi bi-plus-lg" /> Nouveau
                    </button>
                  </div>
                )}
              </label>
              <label className="pur-field">
                <span>Date d’achat *</span>
                <input className="optm-input" type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
              </label>
              <label className="pur-field">
                <span>N° facture / bon</span>
                <input className="optm-input" value={invoiceRef} onChange={(e) => setInvoiceRef(e.target.value)} maxLength={60} placeholder="ex : FA-2026-118" />
              </label>
            </div>

            {supplier && !newSupplier && (supplier.phone || supplier.email || supplier.contact) && (
              <div className="pur-supplier-card">
                {supplier.contact && (
                  <span>
                    <i className="bi bi-person" /> {supplier.contact}
                  </span>
                )}
                {supplier.phone && (
                  <a href={`tel:${supplier.phone}`}>
                    <i className="bi bi-telephone" /> {supplier.phone}
                  </a>
                )}
                {supplier.email && (
                  <a href={`mailto:${supplier.email}`}>
                    <i className="bi bi-envelope" /> {supplier.email}
                  </a>
                )}
                {supplier.ice && (
                  <span>
                    <i className="bi bi-building" /> ICE {supplier.ice}
                  </span>
                )}
              </div>
            )}

            {newSupplier && (
              <div className="pur-new-supplier">
                <div className="pur-new-supplier-title">
                  <i className="bi bi-truck" /> Informations du fournisseur
                  <small>Il sera enregistré avec l’achat et réutilisable ensuite.</small>
                </div>
                <SupplierFields draft={newSupplier} onChange={setNewSupplier} />
              </div>
            )}
          </section>

          {/* 2. Articles */}
          <section className="optm-section">
            <div className="optm-label-row">
              <div className="optm-label">
                <span className="optm-step">2</span> Articles achetés
                <span className="optm-count">{lines.length}</span>
              </div>
              <span className="pur-type-counts">
                <span className="pur-type is-produit">{counts.produit} produit{counts.produit > 1 ? 's' : ''}</span>
                <span className="pur-type is-consommable">
                  {counts.consommable} consommable{counts.consommable > 1 ? 's' : ''}
                </span>
              </span>
            </div>

            <datalist id="pur-labels">
              {suggestions.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>

            <div className="pur-lines">
              <div className="pur-line is-head" aria-hidden="true">
                <span>Type</span>
                <span>Désignation</span>
                <span>Quantité</span>
                <span>Unité</span>
                <span>Prix unitaire</span>
                <span className="text-end">Total</span>
                <span />
              </div>
              {lines.map((l, i) => (
                <div key={l.key} className="pur-line">
                  <div className="pur-type-toggle" role="radiogroup" aria-label={`Type de l’article ${i + 1}`}>
                    {(['produit', 'consommable'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        role="radio"
                        aria-checked={l.type === t}
                        className={l.type === t ? `active is-${t}` : ''}
                        onClick={() => setType(l, t)}
                        title={t === 'produit' ? 'Produit (revendu ou à personnaliser)' : 'Consommable (encre, papier, film…)'}
                      >
                        <i className={`bi ${t === 'produit' ? 'bi-box-seam' : 'bi-droplet-half'}`} />
                        <span>{t === 'produit' ? 'Produit' : 'Conso.'}</span>
                      </button>
                    ))}
                  </div>
                  {l.type === 'produit' ? (
                    <div className="pur-product-pick">
                      <select
                        className="optm-input"
                        value={l.subcategoryId}
                        onChange={(e) => pickSubcategory(l, e.target.value)}
                        aria-label={`Sous-catégorie de l’article ${i + 1}`}
                      >
                        <option value="">Sous-catégorie…</option>
                        {tree
                          .filter((g) => g.subs.length)
                          .map((g) => (
                            <optgroup key={g.category.id} label={g.category.name}>
                              {g.subs.map((sc) => (
                                <option key={sc.id} value={sc.id}>
                                  {sc.name}
                                </option>
                              ))}
                            </optgroup>
                          ))}
                      </select>
                      <select
                        className={`optm-input ${l.productId ? '' : 'is-empty'}`}
                        value={l.productId}
                        onChange={(e) => pickProduct(l, e.target.value)}
                        aria-label={`Produit de l’article ${i + 1}`}
                      >
                        <option value="">{l.label && !l.productId ? `À relier : ${l.label}` : '— Choisir le produit —'}</option>
                        {tree.map((g) => {
                          const list = g.products.filter((p) => !l.subcategoryId || p.subcategoryId === l.subcategoryId);
                          if (!list.length) return null;
                          return (
                            <optgroup key={g.category.id} label={g.category.name}>
                              {list.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name}
                                  {!l.subcategoryId && p.subcategoryId && subName.get(p.subcategoryId) ? ` · ${subName.get(p.subcategoryId)}` : ''}
                                </option>
                              ))}
                            </optgroup>
                          );
                        })}
                      </select>
                    </div>
                  ) : (
                    <div className="pur-label-cell">
                      <input
                        className="optm-input"
                        list="pur-labels"
                        value={l.label}
                        onChange={(e) => setLine(l.key, { label: e.target.value })}
                        maxLength={120}
                        placeholder="ex : Encre sublimation magenta"
                        aria-label={`Désignation de l’article ${i + 1}`}
                      />
                    </div>
                  )}
                  <input
                    className="optm-input pur-num"
                    inputMode="decimal"
                    value={l.quantity}
                    onChange={(e) => setLine(l.key, { quantity: e.target.value })}
                    aria-label={`Quantité de l’article ${i + 1}`}
                  />
                  <select className="optm-input" value={l.unit} onChange={(e) => setLine(l.key, { unit: e.target.value })} aria-label={`Unité de l’article ${i + 1}`}>
                    {UNITS.map((u) => (
                      <option key={u}>{u}</option>
                    ))}
                  </select>
                  <div className="pur-money">
                    <input
                      className="optm-input pur-num"
                      inputMode="decimal"
                      value={l.unitPrice}
                      onChange={(e) => setLine(l.key, { unitPrice: e.target.value })}
                      placeholder="0,00"
                      aria-label={`Prix unitaire de l’article ${i + 1}`}
                    />
                    <span>DH</span>
                  </div>
                  <strong className="pur-line-total">{formatPrice(lineTotal(l))}</strong>
                  <div className="pur-line-actions">
                    <button type="button" onClick={() => duplicateLine(l)} aria-label={`Dupliquer l’article ${i + 1}`} title="Dupliquer">
                      <i className="bi bi-copy" />
                    </button>
                    <button
                      type="button"
                      className="is-danger"
                      onClick={() => removeLine(l.key)}
                      disabled={lines.length === 1}
                      aria-label={`Retirer l’article ${i + 1}`}
                      title="Retirer"
                    >
                      <i className="bi bi-x-lg" />
                    </button>
                  </div>
                  {l.type === 'produit' && (productById.get(l.productId)?.options.length ?? 0) > 0 && (
                    <div className="pur-variant">
                      <span className="pur-variant-title">
                        <i className="bi bi-sliders" /> Variante
                      </span>
                      {productById.get(l.productId)!.options.map((o) => (
                        <div key={o.name} className="pur-variant-group" role="group" aria-label={`${o.name} de l’article ${i + 1}`}>
                          <span className="pur-variant-name">{o.name}</span>
                          {o.values.map((v) => {
                            const on = l.options[o.name] === v.label;
                            return (
                              <button
                                key={v.label}
                                type="button"
                                aria-pressed={on}
                                className={`pur-vpill ${on ? 'active' : ''}`}
                                onClick={() => toggleOption(l, o.name, v.label)}
                              >
                                {o.type === 'color' ? <span className="pur-vswatch" style={{ background: v.hex || '#ddd' }} /> : v.icon && <i className={`bi bi-${v.icon}`} />}
                                {v.label}
                              </button>
                            );
                          })}
                        </div>
                      ))}
                      <span className="pur-variant-hint">Sans choix : toutes les valeurs</span>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="pur-add-lines">
              <button type="button" onClick={() => setLines((ls) => [...ls, newLine('produit')])}>
                <i className="bi bi-box-seam" /> Ajouter un produit
              </button>
              <button type="button" onClick={() => setLines((ls) => [...ls, newLine('consommable')])}>
                <i className="bi bi-droplet-half" /> Ajouter un consommable
              </button>
            </div>
          </section>

          {/* 3. Paiement */}
          <section className="optm-section pur-bottom">
            <div>
              <div className="optm-label">
                <span className="optm-step">3</span> Paiement
              </div>
              <div className="pur-pay" role="radiogroup" aria-label="Statut du paiement">
                {PAYMENTS.map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    role="radio"
                    aria-checked={payment === p.key}
                    className={`is-${p.key} ${payment === p.key ? 'active' : ''}`}
                    onClick={() => setPayment(p.key)}
                  >
                    <i className={`bi ${p.icon}`} /> {p.label}
                  </button>
                ))}
              </div>
              <div className="pur-pay-fields">
                {payment !== 'a-payer' && (
                  <label className="pur-field">
                    <span>Mode de paiement</span>
                    <select className="optm-input" value={method} onChange={(e) => setMethod(e.target.value)}>
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m}>{m}</option>
                      ))}
                    </select>
                  </label>
                )}
                {payment === 'partiel' && (
                  <label className="pur-field">
                    <span>Montant déjà payé</span>
                    <div className="pur-money">
                      <input className="optm-input pur-num" inputMode="decimal" value={amountPaid} onChange={(e) => setAmountPaid(e.target.value)} placeholder="0,00" />
                      <span>DH</span>
                    </div>
                  </label>
                )}
              </div>
              <label className="pur-field">
                <span>Notes</span>
                <textarea className="optm-input" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} placeholder="Remise obtenue, délai de livraison, garantie…" />
              </label>
            </div>

            <div className="pur-summary">
              <div>
                <span>Sous-total articles</span>
                <strong>{formatPrice(subtotal)}</strong>
              </div>
              <label>
                <span>Frais de livraison</span>
                <div className="pur-money">
                  <input className="optm-input pur-num" inputMode="decimal" value={shipping} onChange={(e) => setShipping(e.target.value)} placeholder="0,00" aria-label="Frais de livraison" />
                  <span>DH</span>
                </div>
              </label>
              <div className="pur-summary-total">
                <span>Total de l’achat</span>
                <strong>{formatPrice(total)}</strong>
              </div>
              {payment === 'partiel' && num(amountPaid) > 0 && num(amountPaid) < total && (
                <div className="pur-summary-due">
                  <span>Reste à payer</span>
                  <strong>{formatPrice(round2(total - num(amountPaid)))}</strong>
                </div>
              )}
              {payment === 'a-payer' && total > 0 && (
                <div className="pur-summary-due">
                  <span>Reste à payer</span>
                  <strong>{formatPrice(total)}</strong>
                </div>
              )}
            </div>
          </section>
        </Modal.Body>

        <div className="optm-foot">
          <span className="optm-foot-info">
            <i className="bi bi-cloud-check" /> Enregistré dans la collection achats
          </span>
          <div className="d-flex gap-2">
            <button type="button" className="espace-btn espace-btn-ghost" onClick={onClose}>
              Annuler
            </button>
            <button type="submit" className="espace-btn espace-btn-primary" disabled={saving}>
              {saving ? <Spinner size="sm" /> : <i className="bi bi-check2" />}
              {purchase ? 'Enregistrer' : 'Enregistrer l’achat'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
