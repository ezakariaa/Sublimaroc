import { useState, type FormEvent } from 'react';
import { Modal, Spinner } from 'react-bootstrap';
import { api } from '../../lib/api';
import { unitLabel } from '../../lib/format';
import type { StockItem } from '../../lib/types';
import { variantText } from './VariantChips';

export type MoveTab = 'sortie' | 'entree' | 'inventaire' | 'seuil';

const TABS: { key: MoveTab; label: string; icon: string; text: string }[] = [
  { key: 'sortie', label: 'Sortie', icon: 'bi-box-arrow-right', text: 'Consommation, perte, casse…' },
  { key: 'entree', label: 'Entrée', icon: 'bi-box-arrow-in-left', text: 'Retour, don, ajout hors achat' },
  { key: 'inventaire', label: 'Inventaire', icon: 'bi-clipboard-check', text: 'Quantité réellement comptée' },
  { key: 'seuil', label: 'Seuil d’alerte', icon: 'bi-bell', text: 'Prévenir quand le stock est bas' },
];

const REASONS: Record<'sortie' | 'entree', string[]> = {
  sortie: ['Utilisé en production', 'Perte / casse', 'Défaut d’impression', 'Échantillon', 'Usage interne'],
  entree: ['Retour client', 'Retour fournisseur', 'Don / cadeau', 'Correction'],
};

const today = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const num = (v: string) => {
  const n = Number(v.replace(',', '.').replace(/\s/g, ''));
  return Number.isFinite(n) ? n : NaN;
};
const fmt = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 2 });

interface Props {
  item: StockItem;
  initialTab: MoveTab;
  onClose: () => void;
  onSaved: (message: string) => void;
}

/** Mouvement de stock d'un article : sortie, entrée, inventaire ou seuil d'alerte */
export default function StockMoveModal({ item, initialTab, onClose, onSaved }: Props) {
  const [tab, setTab] = useState<MoveTab>(initialTab);
  const [quantity, setQuantity] = useState(initialTab === 'inventaire' ? String(Math.max(0, item.quantity)) : initialTab === 'seuil' ? String(item.minQty || '') : '');
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(today());
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const switchTab = (t: MoveTab) => {
    setTab(t);
    setError(null);
    setReason('');
    setQuantity(t === 'inventaire' ? String(Math.max(0, item.quantity)) : t === 'seuil' ? String(item.minQty || '') : '');
  };

  const q = num(quantity);
  const after = tab === 'sortie' ? item.quantity - (q || 0) : tab === 'entree' ? item.quantity + (q || 0) : tab === 'inventaire' ? q || 0 : item.quantity;
  const diff = tab === 'inventaire' && Number.isFinite(q) ? Math.round((q - item.quantity) * 100) / 100 : 0;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!Number.isFinite(q) || q < 0) return setError('Indiquez une quantité valide.');
    if ((tab === 'sortie' || tab === 'entree') && q <= 0) return setError('La quantité doit être supérieure à 0.');
    if (tab === 'sortie' && q > Math.max(0, item.quantity)) return setError(`Stock insuffisant : il reste ${fmt(item.quantity)} ${unitLabel(item.unit, item.quantity)}.`);
    setSaving(true);
    try {
      if (tab === 'seuil') {
        await api.put(`/stock/${item.key}/settings`, { minQty: q });
        onSaved(q ? `Alerte de « ${item.label} » fixée à ${fmt(q)} ${unitLabel(item.unit, q)}.` : `Alerte de « ${item.label} » désactivée.`);
      } else {
        await api.post('/stock/movements', { key: item.key, kind: tab, quantity: q, reason: reason || undefined, note, date });
        onSaved(
          tab === 'inventaire'
            ? diff === 0
              ? `Inventaire de « ${item.label} » : aucun écart.`
              : `Inventaire de « ${item.label} » : écart de ${diff > 0 ? '+' : '−'}${fmt(Math.abs(diff))} ${unitLabel(item.unit, diff)}.`
            : `${tab === 'sortie' ? 'Sortie' : 'Entrée'} de ${fmt(q)} ${unitLabel(item.unit, q)} pour « ${item.label} ».`,
        );
      }
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  };

  const current = TABS.find((t) => t.key === tab)!;

  return (
    <Modal show onHide={onClose} centered size="lg" dialogClassName="optm-dialog" contentClassName="optm-content">
      <form onSubmit={onSubmit} className="option-modal-form" noValidate>
        <div className="optm-head">
          <span className={`optm-head-icon stk-head-icon is-${item.type}`}>
            <i className={`bi ${item.type === 'produit' ? 'bi-box-seam' : 'bi-droplet-half'}`} />
          </span>
          <div className="optm-head-text">
            <span className="optm-eyebrow">Mouvement de stock</span>
            <h2>
              {item.label}
              {item.options && <small className="pur-head-variant">{variantText(item.options)}</small>}
            </h2>
          </div>
          <button type="button" className="optm-close" onClick={onClose} aria-label="Fermer">
            <i className="bi bi-x-lg" />
          </button>
        </div>

        <div className="optm-body">
          {error && (
            <div className="optm-error" role="alert">
              <i className="bi bi-exclamation-circle" />
              {error}
            </div>
          )}

          <div className="stk-tabs" role="tablist">
            {TABS.map((t) => (
              <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className={`is-${t.key} ${tab === t.key ? 'active' : ''}`} onClick={() => switchTab(t.key)}>
                <i className={`bi ${t.icon}`} />
                <span>{t.label}</span>
              </button>
            ))}
          </div>
          <p className="stk-tab-text">{current.text}</p>

          <div className="stk-move-grid">
            <div className="stk-current">
              <span>Stock actuel</span>
              <strong className={item.quantity <= 0 ? 'is-out' : ''}>
                {fmt(item.quantity)} <small>{unitLabel(item.unit, item.quantity)}</small>
              </strong>
              {item.minQty > 0 && <em>Alerte à {fmt(item.minQty)}</em>}
            </div>
            <i className="bi bi-arrow-right stk-arrow" />
            <div className={`stk-current is-after ${tab === 'seuil' ? 'is-seuil' : ''}`}>
              <span>{tab === 'seuil' ? 'Nouveau seuil' : 'Après le mouvement'}</span>
              <strong className={tab !== 'seuil' && after <= 0 ? 'is-out' : ''}>
                {tab === 'seuil' ? (Number.isFinite(q) && q > 0 ? fmt(q) : '—') : fmt(Math.round(after * 100) / 100)} <small>{unitLabel(item.unit, tab === 'seuil' ? q || 0 : after)}</small>
              </strong>
              {tab === 'inventaire' && diff !== 0 && Number.isFinite(q) && (
                <em className={diff > 0 ? 'is-plus' : 'is-minus'}>
                  Écart {diff > 0 ? '+' : '−'}
                  {fmt(Math.abs(diff))}
                </em>
              )}
            </div>
          </div>

          <div className="pur-fields">
            <label className="pur-field">
              <span>{tab === 'inventaire' ? 'Quantité comptée' : tab === 'seuil' ? 'Alerter à partir de (0 = jamais)' : 'Quantité'}</span>
              <div className="pur-money">
                <input className="optm-input pur-num" inputMode="decimal" value={quantity} onChange={(e) => setQuantity(e.target.value)} autoFocus placeholder="0" />
                <span>{item.unit}</span>
              </div>
            </label>
            {tab !== 'seuil' && (
              <label className="pur-field">
                <span>Date</span>
                <input className="optm-input" type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
              </label>
            )}
          </div>

          {(tab === 'sortie' || tab === 'entree') && (
            <div className="stk-reasons">
              <span>Motif</span>
              <div>
                {REASONS[tab].map((r) => (
                  <button key={r} type="button" className={reason === r ? 'active' : ''} onClick={() => setReason(reason === r ? '' : r)}>
                    {r}
                  </button>
                ))}
              </div>
            </div>
          )}
          {tab !== 'seuil' && (
            <label className="pur-field">
              <span>Note (facultatif)</span>
              <input className="optm-input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="ex : commande n°…, client, lot…" />
            </label>
          )}
        </div>

        <div className="optm-foot">
          <span className="optm-foot-info">
            <i className="bi bi-info-circle" /> Les achats ajoutent le stock automatiquement
          </span>
          <div className="d-flex gap-2">
            <button type="button" className="espace-btn espace-btn-ghost" onClick={onClose}>
              Annuler
            </button>
            <button type="submit" className="espace-btn espace-btn-primary" disabled={saving}>
              {saving ? <Spinner size="sm" /> : <i className="bi bi-check2" />}
              {tab === 'seuil' ? 'Enregistrer le seuil' : tab === 'inventaire' ? 'Valider l’inventaire' : `Enregistrer la ${tab === 'sortie' ? 'sortie' : 'entrée'}`}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
