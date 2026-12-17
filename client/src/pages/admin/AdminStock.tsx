import { useState } from 'react';
import { Alert, Spinner } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { formatDate, formatPrice, unitLabel } from '../../lib/format';
import { useFetch } from '../../lib/hooks';
import type { StockItem, Subcategory } from '../../lib/types';
import VariantChips, { variantText } from './VariantChips';
import StockHistoryModal from './StockHistoryModal';
import StockMoveModal, { type MoveTab } from './StockMoveModal';

type StatusFilter = 'all' | 'ok' | 'low' | 'out';

const GROUPS = [
  { type: 'produit' as const, title: 'Produits', icon: 'bi-box-seam', tone: 'cyan' },
  { type: 'consommable' as const, title: 'Consommables', icon: 'bi-droplet-half', tone: 'amber' },
];
const STATUS: Record<StockItem['status'], { label: string; icon: string }> = {
  ok: { label: 'En stock', icon: 'bi-check-circle' },
  low: { label: 'Stock bas', icon: 'bi-exclamation-triangle' },
  out: { label: 'Rupture', icon: 'bi-x-octagon' },
};
const fmt = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 });

/** Suivi du stock des produits et consommables achetés */
export default function AdminStock() {
  const { data, loading, error, reload } = useFetch<StockItem[]>('/stock');
  const { data: subs } = useFetch<Subcategory[]>('/subcategories?all=1');
  const subName = new Map((subs ?? []).map((sc) => [sc.id, sc.name]));
  const items = data ?? [];
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [moving, setMoving] = useState<{ item: StockItem; tab: MoveTab } | null>(null);
  const [history, setHistory] = useState<StockItem | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const counts = {
    all: items.length,
    ok: items.filter((i) => i.status === 'ok').length,
    low: items.filter((i) => i.status === 'low').length,
    out: items.filter((i) => i.status === 'out').length,
  };
  const totalValue = items.reduce((s, i) => s + i.value, 0);

  const term = q.trim().toLowerCase();
  const rows = items.filter(
    (i) =>
      (status === 'all' || i.status === status) &&
      (!term ||
        i.label.toLowerCase().includes(term) ||
        variantText(i.options).toLowerCase().includes(term) ||
        i.suppliers.some((s) => s.toLowerCase().includes(term))),
  );
  const groups = GROUPS.map((g) => ({ ...g, rows: rows.filter((i) => i.type === g.type) })).filter((g) => g.rows.length);

  const toggle = (k: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });

  return (
    <div className="opt-page">
      <header className="opt-head">
        <div>
          <span className="opt-eyebrow stk-eyebrow">
            <i className="bi bi-boxes" /> Gestion
          </span>
          <h1>Stock</h1>
          <p>Produits et consommables achetés : quantités disponibles, sorties, inventaires et alertes de stock bas.</p>
        </div>
        <div className="opt-head-actions">
          <Link to="/admin/achats" className="espace-btn espace-btn-primary">
            <i className="bi bi-cart-plus" /> Enregistrer un achat
          </Link>
        </div>
      </header>

      <div className="opt-summary">
        {[
          { tone: 'blue', icon: 'bi-boxes', value: counts.all, label: 'Articles suivis' },
          { tone: 'magenta', icon: 'bi-cash-coin', value: formatPrice(Math.round(totalValue * 100) / 100), label: 'Valeur du stock (coût d’achat)' },
          { tone: 'amber', icon: 'bi-exclamation-triangle', value: counts.low, label: 'Stock bas' },
          { tone: 'slate', icon: 'bi-x-octagon', value: counts.out, label: 'En rupture' },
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

      {error && <Alert variant="danger">{error}</Alert>}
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
            <input type="search" placeholder="Rechercher un article ou un fournisseur…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher" />
          </div>
          <div className="opt-filters" role="group" aria-label="Filtrer par état du stock">
            {(
              [
                { key: 'all', label: 'Tous', icon: 'bi-grid' },
                { key: 'ok', label: 'En stock', icon: 'bi-check-circle' },
                { key: 'low', label: 'Stock bas', icon: 'bi-exclamation-triangle' },
                { key: 'out', label: 'Rupture', icon: 'bi-x-octagon' },
              ] as const
            ).map((f) => (
              <button key={f.key} type="button" className={status === f.key ? 'active' : ''} onClick={() => setStatus(f.key)} aria-pressed={status === f.key}>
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
        ) : !items.length ? (
          <div className="opt-empty">
            <span className="opt-empty-icon">
              <i className="bi bi-boxes" />
            </span>
            <h2>Le stock est vide</h2>
            <p>Chaque achat enregistré ajoute ses produits et consommables au stock.</p>
            <Link to="/admin/achats" className="espace-btn espace-btn-primary">
              <i className="bi bi-cart-plus" /> Enregistrer un achat
            </Link>
          </div>
        ) : !rows.length ? (
          <div className="opt-empty">
            <span className="opt-empty-icon">
              <i className="bi bi-search" />
            </span>
            <h2>Aucun résultat</h2>
            <p>Aucun article ne correspond à ces filtres.</p>
          </div>
        ) : (
          <div className="prod-groups">
            {groups.map((g) => {
              const isOpen = !collapsed.has(g.type);
              const value = g.rows.reduce((s, i) => s + i.value, 0);
              return (
                <section key={g.type} className={`prod-group tone-${g.tone} ${isOpen ? '' : 'is-collapsed'}`}>
                  <button type="button" className="prod-group-tab" onClick={() => toggle(g.type)} aria-expanded={isOpen}>
                    <span className="prod-group-icon">
                      <i className={`bi ${g.icon}`} />
                    </span>
                    <span className="prod-group-name">{g.title}</span>
                    <span className="prod-group-count">
                      {g.rows.length} article{g.rows.length > 1 ? 's' : ''} · {formatPrice(Math.round(value * 100) / 100)}
                    </span>
                    <i className="bi bi-chevron-down prod-group-chevron" />
                  </button>
                  {isOpen && (
                    <div className="prod-group-card">
                      <table className="opt-table stk-table">
                        <colgroup>
                          <col className="stk-col-article" />
                          <col className="stk-col-stock" />
                          <col className="stk-col-cost" />
                          <col className="stk-col-status" />
                          <col className="stk-col-actions" />
                        </colgroup>
                        <thead className="visually-hidden">
                          <tr>
                            <th>Article</th>
                            <th>Stock</th>
                            <th>Coût</th>
                            <th>État</th>
                            <th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {g.rows.map((i) => {
                            const scale = Math.max(i.purchased, i.minQty * 2, i.quantity, 1);
                            const pct = Math.max(0, Math.min(100, (i.quantity / scale) * 100));
                            const minPct = i.minQty ? Math.min(100, (i.minQty / scale) * 100) : null;
                            return (
                              <tr key={i.key} className={`is-${i.status}`}>
                                <td data-label="Article">
                                  <div className="opt-name">
                                    <span className={`stk-icon is-${i.type}`}>
                                      <i className={`bi ${i.type === 'produit' ? 'bi-box-seam' : 'bi-droplet-half'}`} />
                                    </span>
                                    <div className="min-w-0">
                                      <button type="button" className="opt-name-link" onClick={() => setHistory(i)}>
                                        {i.label}
                                      </button>
                                      <VariantChips options={i.options} subcategory={i.subcategoryId ? subName.get(i.subcategoryId) : undefined} />
                                      <div className="stk-sub">
                                        {i.productId && (
                                          <span className="stk-linked">
                                            <i className="bi bi-link-45deg" /> Catalogue
                                          </span>
                                        )}
                                        <span title={i.suppliers.join(', ')}>
                                          <i className="bi bi-truck" /> {i.suppliers.join(', ')}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                </td>
                                <td data-label="Stock">
                                  <div className="stk-qty">
                                    <strong>{fmt(i.quantity)}</strong> <span>{unitLabel(i.unit, i.quantity)}</span>
                                  </div>
                                  <div className="stk-gauge" title={i.minQty ? `Alerte à ${fmt(i.minQty)} ${unitLabel(i.unit, i.minQty)}` : 'Aucune alerte'}>
                                    <span style={{ width: `${pct}%` }} />
                                    {minPct !== null && <i style={{ left: `${minPct}%` }} />}
                                  </div>
                                  <div className="stk-flow">
                                    <span className="is-plus" title="Acheté">
                                      <i className="bi bi-cart-check" /> +{fmt(i.purchased)}
                                    </span>
                                    {i.sold > 0 && (
                                      <span className="is-minus" title="Vendu (commandes)">
                                        <i className="bi bi-bag" /> −{fmt(i.sold)}
                                      </span>
                                    )}
                                    {i.used > 0 && (
                                      <span className="is-minus" title="Sorties">
                                        <i className="bi bi-box-arrow-right" /> −{fmt(i.used)}
                                      </span>
                                    )}
                                    {i.adjusted !== 0 && (
                                      <span className={i.adjusted > 0 ? 'is-plus' : 'is-minus'} title="Entrées et inventaires">
                                        <i className="bi bi-clipboard-check" /> {i.adjusted > 0 ? '+' : '−'}
                                        {fmt(Math.abs(i.adjusted))}
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td data-label="Coût" className="stk-cost">
                                  <strong>{formatPrice(i.value)}</strong>
                                  <small>
                                    {formatPrice(i.avgCost)} / {i.unit} en moyenne
                                  </small>
                                  {i.lastPurchase && <small>Dernier achat {formatDate(i.lastPurchase)}</small>}
                                </td>
                                <td data-label="État">
                                  <span className={`stk-badge is-${i.status}`}>
                                    <i className={`bi ${STATUS[i.status].icon}`} /> {STATUS[i.status].label}
                                  </span>
                                  {i.minQty > 0 && <small className="stk-min">alerte à {fmt(i.minQty)}</small>}
                                </td>
                                <td className="opt-actions stk-actions">
                                  <button type="button" className="stk-out-btn" onClick={() => setMoving({ item: i, tab: 'sortie' })} disabled={i.quantity <= 0} title="Enregistrer une sortie">
                                    <i className="bi bi-dash-lg" /> Sortie
                                  </button>
                                  <button type="button" className="opt-action" onClick={() => setMoving({ item: i, tab: 'inventaire' })} aria-label={`Inventaire de ${i.label}`} title="Inventaire">
                                    <i className="bi bi-clipboard-check" />
                                  </button>
                                  <button type="button" className="opt-action" onClick={() => setMoving({ item: i, tab: 'seuil' })} aria-label={`Seuil d’alerte de ${i.label}`} title="Seuil d’alerte">
                                    <i className={`bi ${i.minQty ? 'bi-bell-fill' : 'bi-bell'}`} />
                                  </button>
                                  <button type="button" className="opt-action" onClick={() => setHistory(i)} aria-label={`Historique de ${i.label}`} title="Historique">
                                    <i className="bi bi-clock-history" />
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

        {!loading && items.length > 0 && (
          <div className="opt-footer">
            <span>
              {rows.length} article{rows.length > 1 ? 's' : ''}
            </span>
            <span>
              <i className="bi bi-info-circle" /> Les commandes confirmées retirent du stock les articles reliés au catalogue.
            </span>
          </div>
        )}
      </section>

      {moving && (
        <StockMoveModal
          item={moving.item}
          initialTab={moving.tab}
          onClose={() => setMoving(null)}
          onSaved={(message) => {
            setMoving(null);
            setNotice(message);
            reload();
          }}
        />
      )}
      {history && (
        <StockHistoryModal
          item={items.find((i) => i.key === history.key) ?? history}
          onClose={() => setHistory(null)}
          onChanged={() => {
            reload();
            setNotice('Mouvement annulé.');
          }}
        />
      )}
    </div>
  );
}
