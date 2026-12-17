import { useState, type FormEvent } from 'react';
import { Modal, Spinner } from 'react-bootstrap';
import { api } from '../../lib/api';
import type { Supplier } from '../../lib/types';

export type SupplierDraft = Omit<Supplier, 'id' | 'createdAt' | 'updatedAt'>;

export const emptySupplier = (): SupplierDraft => ({ name: '', contact: '', phone: '', email: '', address: '', city: '', ice: '', notes: '' });

export const supplierDraftOf = (s: Supplier): SupplierDraft => ({
  name: s.name,
  contact: s.contact ?? '',
  phone: s.phone ?? '',
  email: s.email ?? '',
  address: s.address ?? '',
  city: s.city ?? '',
  ice: s.ice ?? '',
  notes: s.notes ?? '',
});

/** Champs d'un fournisseur, partagés par sa fiche et par la saisie rapide dans un achat */
export function SupplierFields({ draft, onChange, autoFocus }: { draft: SupplierDraft; onChange: (d: SupplierDraft) => void; autoFocus?: boolean }) {
  const set = (k: keyof SupplierDraft) => (e: { target: { value: string } }) => onChange({ ...draft, [k]: e.target.value });
  return (
    <div className="pur-fields">
      <label className="pur-field is-wide">
        <span>Nom du fournisseur *</span>
        <input className="optm-input" value={draft.name} onChange={set('name')} maxLength={80} placeholder="ex : Papeterie Atlas" autoFocus={autoFocus} />
      </label>
      <label className="pur-field">
        <span>Personne à contacter</span>
        <input className="optm-input" value={draft.contact} onChange={set('contact')} maxLength={80} placeholder="Nom et prénom" />
      </label>
      <label className="pur-field">
        <span>Téléphone</span>
        <input className="optm-input" type="tel" value={draft.phone} onChange={set('phone')} maxLength={30} placeholder="06 00 00 00 00" />
      </label>
      <label className="pur-field">
        <span>E-mail</span>
        <input className="optm-input" type="email" value={draft.email} onChange={set('email')} maxLength={120} placeholder="contact@fournisseur.ma" />
      </label>
      <label className="pur-field">
        <span>Ville</span>
        <input className="optm-input" value={draft.city} onChange={set('city')} maxLength={60} placeholder="Casablanca" />
      </label>
      <label className="pur-field is-wide">
        <span>Adresse</span>
        <input className="optm-input" value={draft.address} onChange={set('address')} maxLength={160} placeholder="Rue, quartier…" />
      </label>
      <label className="pur-field">
        <span>ICE</span>
        <input className="optm-input" value={draft.ice} onChange={set('ice')} maxLength={30} placeholder="Identifiant commun de l’entreprise" />
      </label>
      <label className="pur-field">
        <span>Notes</span>
        <input className="optm-input" value={draft.notes} onChange={set('notes')} maxLength={500} placeholder="Délais, conditions, remise…" />
      </label>
    </div>
  );
}

interface Props {
  /** null : nouveau fournisseur */
  supplier: Supplier | null;
  onClose: () => void;
  onSaved: (name: string, created: boolean) => void;
}

/** Fiche fournisseur (collection `suppliers`) */
export default function SupplierFormModal({ supplier, onClose, onSaved }: Props) {
  const [draft, setDraft] = useState<SupplierDraft>(() => (supplier ? supplierDraftOf(supplier) : emptySupplier()));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (draft.name.trim().length < 2) return setError('Indiquez le nom du fournisseur.');
    setSaving(true);
    setError(null);
    try {
      if (supplier) await api.put(`/suppliers/${supplier.id}`, draft);
      else await api.post('/suppliers', draft);
      onSaved(draft.name.trim(), !supplier);
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  };

  return (
    <Modal show onHide={onClose} centered scrollable size="lg" dialogClassName="optm-dialog" contentClassName="optm-content">
      <form onSubmit={onSubmit} className="option-modal-form" noValidate>
        <div className="optm-head">
          <span className="optm-head-icon pur-head-icon">
            <i className="bi bi-truck" />
          </span>
          <div className="optm-head-text">
            <span className="optm-eyebrow">{supplier ? 'Modifier le fournisseur' : 'Nouveau fournisseur'}</span>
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
          <SupplierFields draft={draft} onChange={setDraft} autoFocus />
        </Modal.Body>
        <div className="optm-foot">
          <span className="optm-foot-info">
            <i className="bi bi-cloud-check" /> Enregistré dans la collection fournisseurs
          </span>
          <div className="d-flex gap-2">
            <button type="button" className="espace-btn espace-btn-ghost" onClick={onClose}>
              Annuler
            </button>
            <button type="submit" className="espace-btn espace-btn-primary" disabled={saving}>
              {saving ? <Spinner size="sm" /> : <i className="bi bi-check2" />}
              {supplier ? 'Enregistrer' : 'Créer le fournisseur'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
