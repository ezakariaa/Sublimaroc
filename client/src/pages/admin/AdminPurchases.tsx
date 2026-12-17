import { Fragment, useMemo, useState } from 'react';
import { Alert, Spinner } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { formatDate, formatPrice, unitLabel } from '../../lib/format';
import { useFetch } from '../../lib/hooks';
import type { Product, Purchase, PurchasePayment, Supplier, Subcategory } from '../../lib/types';
import VariantChips from './VariantChips';
import PurchaseFormModal, { PAYMENTS } from './PurchaseFormModal';
import SupplierFormModal, { SupplierAvatar } from './SupplierFormModal';

type Tab = 'achats' | 'fournisseurs';
type PayFilter = 'all' | 'paye' | 'due';

const GROUP_TONES = ['violet', 'cyan', 'orange', 'green', 'magenta', 'amber'];
const PAY_LABEL: Record<PurchasePayment, string> = { paye: 'Payé', partiel: 'Partiel', 'a-payer': 'À payer' };
const monthLabel = (key: string) => {
  const [y, m] = key.split('-').map(Number);
  const label = new Date(y, m - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  return label.charAt(0).toUpperCase() + label.slice(1);
};
const due = (p: Purchase) => Math.max(0, Math.round((p.total - p.amountPaid) * 100) / 100);

/** Achats de produits et de consommables, et fiches fournisseurs */
export default function AdminPurchases() {
  const purchasesQ = useFetch<Purchase[]>('/purchases');
  const suppliersQ = useFetch<Supplier[]>('/suppliers');
  const supplierLogo = useMemo(
    () => new Map((suppliersQ.data ?? []).filter((s) => s.logo).map((s) => [s.id, s.logo!])),
    [suppliersQ.data],
  );
  const productsQ = useFetch<Product[]>('/products?all=1&sort=name');
  const subsQ = useFetch<Subcategory[]>('/subcategories?all=1');
  const subName = useMemo(() => new Map((subsQ.data ?? []).map((sc) => [sc.id, sc.name])), [subsQ.data]);
  const purchases = useMemo(() => purchasesQ.data ?? [], [purchasesQ.data]);
  const suppliers = useMemo(() => suppliersQ.data ?? [], [suppliersQ.data]);

  const [tab, setTab] = useState<Tab>('achats');
  const [q, setQ] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [pay, setPay] = useState<PayFilter>('all');
  const [editing, setEditing] = useState<Purchase | 'new' | null>(null);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | 'new' | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loading = purchasesQ.loading || suppliersQ.loading;
  const reloadAll = () => {
    purchasesQ.reload();
    suppliersQ.reload();
  };

  const monthKey = new Date().toISOString().slice(0, 7);
  const stats = {
    month: purchases.filter((p) => p.date.startsWith(monthKey)).reduce((s, p) => s + p.total, 0),
    count: purchases.length,
    due: purchases.reduce((s, p) => s + due(p), 0),
    dueCount: purchases.filter((p) => due(p) > 0).length,
  };

  const knownLabels = useMemo(() => [...new Set(purchases.flatMap((p) => p.items.map((i) => i.label)))], [purchases]);

  const term = q.trim().toLowerCase();
  const rows = purchases.filter(
    (p) =>
      (!supplierFilter || p.supplierId === supplierFilter) &&
      (pay === 'all' || (pay === 'paye' ? due(p) === 0 : due(p) > 0)) &&
      (!term ||
        p.number.toLowerCase().includes(term) ||
        p.supplierName.toLowerCase().includes(term) ||
        (p.invoiceRef ?? '').toLowerCase().includes(term) ||
        p.items.some((i) => i.label.toLowerCase().includes(term))),
  );

  /** Achats regroupés par mois, du plus récent au plus ancien */
  const groups = useMemo(() => {
    const map = new Map<string, Purchase[]>();
    for (const p of rows) map.set(p.date.slice(0, 7), [...(map.get(p.date.slice(0, 7)) ?? []), p]);
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([key, list]) => ({ key, rows: list, total: list.reduce((s, p) => s + p.total, 0) }));
  }, [rows]);
  const allCollapsed = groups.length > 0 && groups.every((g) => collapsed.has(g.key));
  const toggleGroup = (key: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  /** Totaux par fournisseur */
  const supplierRows = useMemo(
    () =>
      suppliers
        .map((s) => {
          const own = purchases.filter((p) => p.supplierId === s.id);
          return {
            supplier: s,
            count: own.length,
            total: own.reduce((sum, p) => sum + p.total, 0),
            due: own.reduce((sum, p) => sum + due(p), 0),
            last: own.reduce<string | null>((d, p) => (!d || p.date > d ? p.date : d), null),
          };
        })
        .filter(({ supplier: s }) => !term || [s.name, s.contact, s.city, s.phone, s.email].some((v) => v?.toLowerCase().includes(term))),
    [suppliers, purchases, term],
  );

  const removePurchase = async (p: Purchase) => {
    if (!confirm(`Supprimer l’achat ${p.number} (${p.supplierName}, ${formatPrice(p.total)}) ?`)) return;
    setBusyId(p.id);
    setActionError(null);
    try {
      await api.del(`/purchases/${p.id}`);
      setNotice(`Achat ${p.number} supprimé.`);
      reloadAll();
    } catch (e) {
      setActionError((e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const removeSupplier = async (s: Supplier) => {
    if (!confirm(`Supprimer le fournisseur « ${s.name} » ?`)) return;
    setBusyId(s.id);
    setActionError(null);
    try {
      await api.del(`/suppliers/${s.id}`);
      setNotice(`Fournisseur « ${s.name} » supprimé.`);
      reloadAll();
    } catch (e) {
      setActionError((e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const error = purchasesQ.error ?? suppliersQ.error;

  return (
    <div className="opt-page">
      <header className="opt-head">
        <div>
          <span className="opt-eyebrow pur-eyebrow">
            <i className="bi bi-cart-check" /> Gestion
          </span>
          <h1>Achats & fournisseurs</h1>
          <p>Produits et consommables achetés : prix d’achat, quantités, fournisseur et paiement.</p>
        </div>
        <div className="opt-head-actions">
          <button type="button" className="espace-btn espace-btn-ghost" onClick={() => setEditingSupplier('new')}>
            <i className="bi bi-truck" /> Nouveau fournisseur
          </button>
          <button type="button" className="espace-btn espace-btn-primary" onClick={() => setEditing('new')}>
            <i className="bi bi-plus-lg" /> Nouvel achat
          </button>
        </div>
      </header>

      <div className="opt-summary">
        {[
          { tone: 'magenta', icon: 'bi-calendar-month', value: formatPrice(stats.month), label: 'Achats ce mois-ci' },
          { tone: 'blue', icon: 'bi-receipt', value: stats.count, label: 'Achats enregistrés' },
          { tone: 'amber', icon: 'bi-hourglass-split', value: formatPrice(stats.due), label: stats.dueCount ? `Reste à payer (${stats.dueCount})` : 'Reste à payer' },
          { tone: 'slate', icon: 'bi-truck', value: suppliers.length, label: 'Fournisseurs' },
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
        <div className="pur-tabs" role="tablist">
          {(
            [
              { key: 'achats', label: 'Achats', icon: 'bi-receipt', count: purchases.length },
              { key: 'fournisseurs', label: 'Fournisseurs', icon: 'bi-truck', count: suppliers.length },
            ] as const
          ).map((t) => (
            <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className={tab === t.key ? 'active' : ''} onClick={() => setTab(t.key)}>
              <i className={`bi ${t.icon}`} /> {t.label}
              <span className="opt-filter-count">{t.count}</span>
            </button>
          ))}
        </div>

        <div className="opt-toolbar">
          <div className="d-flex gap-2 flex-wrap flex-grow-1">
            <div className="opt-search">
              <i className="bi bi-search" />
              <input
                type="search"
                placeholder={tab === 'achats' ? 'N°, fournisseur, article, facture…' : 'Nom, ville, téléphone…'}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                aria-label="Rechercher"
              />
            </div>
            {tab === 'achats' && (
              <select className="opt-select" value={supplierFilter} onChange={(e) => setSupplierFilter(e.target.value)} aria-label="Filtrer par fournisseur">
                <option value="">Tous les fournisseurs</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}
          </div>
          {tab === 'achats' && groups.length > 1 && (
            <button type="button" className="prod-collapse-all" onClick={() => setCollapsed(allCollapsed ? new Set() : new Set(groups.map((g) => g.key)))}>
              <i className={`bi ${allCollapsed ? 'bi-arrows-expand' : 'bi-arrows-collapse'}`} />
              {allCollapsed ? 'Tout déplier' : 'Tout replier'}
            </button>
          )}
          {tab === 'achats' && (
            <div className="opt-filters" role="group" aria-label="Filtrer par paiement">
              {(
                [
                  { key: 'all', label: 'Tous', icon: 'bi-grid' },
                  { key: 'paye', label: 'Payés', icon: 'bi-check-circle' },
                  { key: 'due', label: 'À payer', icon: 'bi-hourglass-split' },
                ] as const
              ).map((f) => (
                <button key={f.key} type="button" className={pay === f.key ? 'active' : ''} onClick={() => setPay(f.key)} aria-pressed={pay === f.key}>
                  <i className={`bi ${f.icon}`} />
                  {f.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {loading ? (
          <div className="opt-empty">
            <Spinner />
          </div>
        ) : tab === 'achats' ? (
          !purchases.length ? (
            <div className="opt-empty">
              <span className="opt-empty-icon">
                <i className="bi bi-cart-plus" />
              </span>
              <h2>Aucun achat pour l’instant</h2>
              <p>Enregistrez vos achats de produits et de consommables pour suivre vos prix d’achat et vos fournisseurs.</p>
              <button type="button" className="espace-btn espace-btn-primary" onClick={() => setEditing('new')}>
                <i className="bi bi-plus-lg" /> Nouvel achat
              </button>
            </div>
          ) : !rows.length ? (
            <div className="opt-empty">
              <span className="opt-empty-icon">
                <i className="bi bi-search" />
              </span>
              <h2>Aucun résultat</h2>
              <p>Aucun achat ne correspond à ces filtres.</p>
            </div>
          ) : (
            <div className="prod-groups">
              {groups.map((g, gi) => {
                const isOpen = !collapsed.has(g.key);
                return (
                  <section key={g.key} className={`prod-group tone-${GROUP_TONES[gi % GROUP_TONES.length]} ${isOpen ? '' : 'is-collapsed'}`}>
                    <button type="button" className="prod-group-tab" onClick={() => toggleGroup(g.key)} aria-expanded={isOpen}>
                      <span className="prod-group-icon">
                        <i className="bi bi-calendar3" />
                      </span>
                      <span className="prod-group-name">{monthLabel(g.key)}</span>
                      <span className="prod-group-count">
                        {g.rows.length} achat{g.rows.length > 1 ? 's' : ''} · {formatPrice(g.total)}
                      </span>
                      <i className="bi bi-chevron-down prod-group-chevron" />
                    </button>
                    {isOpen && (
                      <div className="prod-group-card">
                        <table className="opt-table pur-table">
                          <thead className="visually-hidden">
                            <tr>
                              <th>Achat</th>
                              <th>Fournisseur</th>
                              <th>Articles</th>
                              <th>Total</th>
                              <th>Paiement</th>
                              <th>Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {g.rows.map((p) => {
                              const open = openId === p.id;
                              const nProd = p.items.filter((i) => i.type === 'produit').length;
                              const nCons = p.items.length - nProd;
                              return (
                                <Fragment key={p.id}>
                                  <tr className={open ? 'is-open' : ''}>
                                    <td data-label="Achat">
                                      <button type="button" className="pur-number" onClick={() => setOpenId(open ? null : p.id)} aria-expanded={open}>
                                        <i className={`bi bi-chevron-${open ? 'down' : 'right'}`} />
                                        <span>
                                          <strong>{p.number}</strong>
                                          <small>
                                            {formatDate(p.date)}
                                            {p.invoiceRef ? ` · ${p.invoiceRef}` : ''}
                                          </small>
                                        </span>
                                      </button>
                                    </td>
                                    <td data-label="Fournisseur">
                                      <span className="pur-supplier">
                                        <SupplierAvatar name={p.supplierName} logo={supplierLogo.get(p.supplierId ?? '')} />
                                        {p.supplierName}
                                      </span>
                                    </td>
                                    <td data-label="Articles">
                                      <div className="pur-chips">
                                        {nProd > 0 && <span className="pur-type is-produit">{nProd} produit{nProd > 1 ? 's' : ''}</span>}
                                        {nCons > 0 && (
                                          <span className="pur-type is-consommable">
                                            {nCons} consommable{nCons > 1 ? 's' : ''}
                                          </span>
                                        )}
                                        <span className="pur-items-preview" title={p.items.map((i) => `${i.label} × ${i.quantity}`).join('\n')}>
                                          {p.items
                                            .slice(0, 2)
                                            .map((i) => i.label)
                                            .join(', ')}
                                          {p.items.length > 2 ? ` +${p.items.length - 2}` : ''}
                                        </span>
                                      </div>
                                    </td>
                                    <td data-label="Total" className="pur-total">
                                      <strong>{formatPrice(p.total)}</strong>
                                      {p.shipping > 0 && <small>dont livraison {formatPrice(p.shipping)}</small>}
                                    </td>
                                    <td data-label="Paiement">
                                      <span className={`pur-pay-badge is-${p.paymentStatus}`}>
                                        <i className={`bi ${PAYMENTS.find((x) => x.key === p.paymentStatus)?.icon}`} /> {PAY_LABEL[p.paymentStatus]}
                                      </span>
                                      {due(p) > 0 && <small className="pur-due">reste {formatPrice(due(p))}</small>}
                                      {due(p) === 0 && p.paymentMethod && <small className="pur-method">{p.paymentMethod}</small>}
                                    </td>
                                    <td className="opt-actions">
                                      <button type="button" className="opt-action" onClick={() => setOpenId(open ? null : p.id)} aria-label={`Détail de ${p.number}`} title="Détail">
                                        <i className="bi bi-eye" />
                                      </button>
                                      <button type="button" className="opt-action" onClick={() => setEditing(p)} aria-label={`Modifier ${p.number}`} title="Modifier">
                                        <i className="bi bi-pencil" />
                                      </button>
                                      <button
                                        type="button"
                                        className="opt-action is-danger"
                                        onClick={() => removePurchase(p)}
                                        disabled={busyId === p.id}
                                        aria-label={`Supprimer ${p.number}`}
                                        title="Supprimer"
                                      >
                                        <i className="bi bi-trash3" />
                                      </button>
                                    </td>
                                  </tr>
                                  {open && (
                                    <tr className="pur-detail-row">
                                      <td colSpan={6}>
                                        <div className="pur-detail">
                                          <table>
                                            <thead>
                                              <tr>
                                                <th>Article</th>
                                                <th>Type</th>
                                                <th className="text-end">Quantité</th>
                                                <th className="text-end">Prix unitaire</th>
                                                <th className="text-end">Total</th>
                                              </tr>
                                            </thead>
                                            <tbody>
                                              {p.items.map((i, idx) => (
                                                <tr key={idx}>
                                                  <td>
                                                    {i.label}
                                                    {i.productId && <i className="bi bi-link-45deg ms-1 text-muted" title="Produit du catalogue" />}
                                                    <VariantChips options={i.options} subcategory={i.subcategoryId ? subName.get(i.subcategoryId) : undefined} />
                                                  </td>
                                                  <td>
                                                    <span className={`pur-type is-${i.type}`}>{i.type === 'produit' ? 'Produit' : 'Consommable'}</span>
                                                  </td>
                                                  <td className="text-end">
                                                    {i.quantity.toLocaleString('fr-FR')} {unitLabel(i.unit, i.quantity)}
                                                  </td>
                                                  <td className="text-end">{formatPrice(i.unitPrice)}</td>
                                                  <td className="text-end fw-semibold">{formatPrice(i.lineTotal)}</td>
                                                </tr>
                                              ))}
                                            </tbody>
                                            <tfoot>
                                              {p.shipping > 0 && (
                                                <tr>
                                                  <td colSpan={4} className="text-end">
                                                    Frais de livraison
                                                  </td>
                                                  <td className="text-end">{formatPrice(p.shipping)}</td>
                                                </tr>
                                              )}
                                              <tr className="is-total">
                                                <td colSpan={4} className="text-end">
                                                  Total
                                                </td>
                                                <td className="text-end">{formatPrice(p.total)}</td>
                                              </tr>
                                            </tfoot>
                                          </table>
                                          {p.notes && (
                                            <p className="pur-detail-notes">
                                              <i className="bi bi-sticky" /> {p.notes}
                                            </p>
                                          )}
                                        </div>
                                      </td>
                                    </tr>
                                  )}
                                </Fragment>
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
          )
        ) : !suppliers.length ? (
          <div className="opt-empty">
            <span className="opt-empty-icon">
              <i className="bi bi-truck" />
            </span>
            <h2>Aucun fournisseur pour l’instant</h2>
            <p>Ajoutez vos fournisseurs avec leurs coordonnées, ou créez-les directement en saisissant un achat.</p>
            <button type="button" className="espace-btn espace-btn-primary" onClick={() => setEditingSupplier('new')}>
              <i className="bi bi-plus-lg" /> Nouveau fournisseur
            </button>
          </div>
        ) : (
          <table className="opt-table sup-table">
            <thead>
              <tr>
                <th>Fournisseur</th>
                <th>Coordonnées</th>
                <th>Achats</th>
                <th>Total acheté</th>
                <th>Dernier achat</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {supplierRows.map(({ supplier: s, count, total, due: d, last }) => (
                <tr key={s.id}>
                  <td data-label="Fournisseur">
                    <div className="opt-name">
                      <SupplierAvatar name={s.name} logo={s.logo} size="lg" />
                      <div className="min-w-0">
                        <button type="button" className="opt-name-link" onClick={() => setEditingSupplier(s)}>
                          {s.name}
                        </button>
                        <div className="sup-sub">
                          {[s.contact, s.city].filter(Boolean).join(' · ') || '—'}
                          {s.ice && <span> · ICE {s.ice}</span>}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td data-label="Coordonnées">
                    <div className="sup-contact">
                      {s.phone && (
                        <a href={`tel:${s.phone}`}>
                          <i className="bi bi-telephone" /> {s.phone}
                        </a>
                      )}
                      {s.email && (
                        <a href={`mailto:${s.email}`}>
                          <i className="bi bi-envelope" /> {s.email}
                        </a>
                      )}
                      {!s.phone && !s.email && <span className="text-muted small">—</span>}
                    </div>
                  </td>
                  <td data-label="Achats">
                    {count ? (
                      <button
                        type="button"
                        className="sup-count"
                        onClick={() => {
                          setSupplierFilter(s.id);
                          setQ('');
                          setTab('achats');
                        }}
                        title="Voir ses achats"
                      >
                        {count} achat{count > 1 ? 's' : ''} <i className="bi bi-arrow-right" />
                      </button>
                    ) : (
                      <span className="text-muted small">Aucun</span>
                    )}
                  </td>
                  <td data-label="Total acheté" className="pur-total">
                    <strong>{formatPrice(total)}</strong>
                    {d > 0 && <small className="pur-due">reste {formatPrice(d)}</small>}
                  </td>
                  <td data-label="Dernier achat" className="small text-muted">
                    {last ? formatDate(last) : '—'}
                  </td>
                  <td className="opt-actions">
                    <button type="button" className="opt-action" onClick={() => setEditingSupplier(s)} aria-label={`Modifier ${s.name}`} title="Modifier">
                      <i className="bi bi-pencil" />
                    </button>
                    <button
                      type="button"
                      className="opt-action is-danger"
                      onClick={() => removeSupplier(s)}
                      disabled={busyId === s.id || count > 0}
                      aria-label={`Supprimer ${s.name}`}
                      title={count > 0 ? 'Ce fournisseur a des achats : supprimez-les d’abord' : 'Supprimer'}
                    >
                      <i className="bi bi-trash3" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {!loading && (
          <div className="opt-footer">
            <span>
              {tab === 'achats' ? `${rows.length} achat${rows.length > 1 ? 's' : ''}` : `${supplierRows.length} fournisseur${supplierRows.length > 1 ? 's' : ''}`}
            </span>
            <span>
              <i className="bi bi-info-circle" /> Une désignation identique à un produit du catalogue y est reliée automatiquement.{' '}
              <Link to="/admin/produits/boutique">Voir les produits</Link>
            </span>
          </div>
        )}
      </section>

      {editing && (
        <PurchaseFormModal
          purchase={editing === 'new' ? null : editing}
          suppliers={suppliers}
          products={productsQ.data ?? []}
          knownLabels={knownLabels}
          onClose={() => setEditing(null)}
          onSaved={(message) => {
            setEditing(null);
            setNotice(message);
            setActionError(null);
            reloadAll();
          }}
        />
      )}
      {editingSupplier && (
        <SupplierFormModal
          supplier={editingSupplier === 'new' ? null : editingSupplier}
          onClose={() => setEditingSupplier(null)}
          onSaved={(name, created) => {
            setEditingSupplier(null);
            setNotice(created ? `Fournisseur « ${name} » ajouté.` : `Fournisseur « ${name} » mis à jour.`);
            setActionError(null);
            reloadAll();
          }}
        />
      )}
    </div>
  );
}
