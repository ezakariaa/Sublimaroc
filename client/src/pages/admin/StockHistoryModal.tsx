import { useState } from 'react';
import { Modal, Spinner } from 'react-bootstrap';
import { api } from '../../lib/api';
import { formatDate, formatPrice, unitLabel } from '../../lib/format';
import { useFetch } from '../../lib/hooks';
import type { StockHistoryRow, StockItem } from '../../lib/types';
import { variantText } from './VariantChips';

const KINDS: Record<StockHistoryRow['kind'], { label: string; icon: string }> = {
  achat: { label: 'Achat', icon: 'bi-cart-check' },
  vente: { label: 'Vente', icon: 'bi-bag' },
  sortie: { label: 'Sortie', icon: 'bi-box-arrow-right' },
  entree: { label: 'Entrée', icon: 'bi-box-arrow-in-left' },
  inventaire: { label: 'Inventaire', icon: 'bi-clipboard-check' },
};
const fmt = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 });

interface Props {
  item: StockItem;
  onClose: () => void;
  /** un mouvement a été annulé : la liste doit être rechargée */
  onChanged: () => void;
}

/** Historique d'un article : achats, ventes, sorties et inventaires */
export default function StockHistoryModal({ item, onClose, onChanged }: Props) {
  const { data, loading, error, reload } = useFetch<StockHistoryRow[]>(`/stock/${item.key}/history`);
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const cancel = async (r: StockHistoryRow) => {
    if (!confirm(`Annuler ce mouvement (${KINDS[r.kind].label}, ${r.quantity > 0 ? '+' : '−'}${fmt(Math.abs(r.quantity))} ${unitLabel(item.unit, r.quantity)}) ?`)) return;
    setBusy(r.id);
    setActionError(null);
    try {
      await api.del(`/stock/movements/${r.id}`);
      reload();
      onChanged();
    } catch (e) {
      setActionError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Modal show onHide={onClose} centered scrollable size="lg" dialogClassName="optm-dialog" contentClassName="optm-content">
      <div className="optm-head">
        <span className={`optm-head-icon stk-head-icon is-${item.type}`}>
          <i className="bi bi-clock-history" />
        </span>
        <div className="optm-head-text">
          <span className="optm-eyebrow">Historique du stock</span>
          <h2>
              {item.label}
              {item.options && <small className="pur-head-variant">{variantText(item.options)}</small>}
            </h2>
        </div>
        <button type="button" className="optm-close" onClick={onClose} aria-label="Fermer">
          <i className="bi bi-x-lg" />
        </button>
      </div>
      <Modal.Body className="optm-body">
        <div className="stk-hist-summary">
          <div>
            <span>Achetés</span>
            <strong className="is-plus">+{fmt(item.purchased)}</strong>
          </div>
          <div>
            <span>Vendus</span>
            <strong className={item.sold ? 'is-minus' : ''}>{item.sold ? `−${fmt(item.sold)}` : '0'}</strong>
          </div>
          <div>
            <span>Sorties</span>
            <strong className={item.used ? 'is-minus' : ''}>{item.used ? `−${fmt(item.used)}` : '0'}</strong>
          </div>
          <div>
            <span>Ajustements</span>
            <strong className={item.adjusted < 0 ? 'is-minus' : 'is-plus'}>
              {item.adjusted > 0 ? '+' : item.adjusted < 0 ? '−' : ''}
              {fmt(Math.abs(item.adjusted))}
            </strong>
          </div>
          <div className="is-total">
            <span>En stock</span>
            <strong>
              {fmt(item.quantity)} <small>{unitLabel(item.unit, item.quantity)}</small>
            </strong>
          </div>
        </div>

        {(error || actionError) && (
          <div className="optm-error" role="alert">
            <i className="bi bi-exclamation-circle" /> {error ?? actionError}
          </div>
        )}
        {loading ? (
          <div className="text-center py-4">
            <Spinner />
          </div>
        ) : !data?.length ? (
          <p className="text-muted">Aucun mouvement.</p>
        ) : (
          <ol className="stk-hist">
            {data.map((r) => (
              <li key={r.id} className={`is-${r.kind}`}>
                <span className="stk-hist-icon">
                  <i className={`bi ${KINDS[r.kind].icon}`} />
                </span>
                <div className="stk-hist-main">
                  <strong>
                    {KINDS[r.kind].label}
                    {r.ref && <span className="stk-hist-ref">{r.ref}</span>}
                  </strong>
                  <small>
                    {formatDate(r.date)}
                    {r.label ? ` · ${r.label}` : ''}
                    {r.unitPrice !== undefined ? ` · ${formatPrice(r.unitPrice)} / ${item.unit}` : ''}
                  </small>
                </div>
                <span className={`stk-hist-qty ${r.quantity < 0 ? 'is-minus' : 'is-plus'}`}>
                  {r.quantity > 0 ? '+' : '−'}
                  {fmt(Math.abs(r.quantity))} <small>{unitLabel(item.unit, r.quantity)}</small>
                </span>
                {r.removable ? (
                  <button type="button" className="stk-hist-undo" onClick={() => cancel(r)} disabled={busy === r.id} title="Annuler ce mouvement" aria-label="Annuler ce mouvement">
                    <i className="bi bi-arrow-counterclockwise" />
                  </button>
                ) : (
                  <span className="stk-hist-undo is-empty" />
                )}
              </li>
            ))}
          </ol>
        )}
      </Modal.Body>
    </Modal>
  );
}
