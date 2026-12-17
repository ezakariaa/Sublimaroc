import { useRef, useState, type FormEvent } from 'react';
import { Modal, Spinner } from 'react-bootstrap';
import { api, fileUrl } from '../../lib/api';
import type { Supplier } from '../../lib/types';

export type SupplierDraft = Omit<Supplier, 'id' | 'createdAt' | 'updatedAt'>;

export const emptySupplier = (): SupplierDraft => ({ name: '', contact: '', phone: '', email: '', address: '', city: '', ice: '', notes: '', logo: '' });

export const supplierDraftOf = (s: Supplier): SupplierDraft => ({
  name: s.name,
  contact: s.contact ?? '',
  phone: s.phone ?? '',
  email: s.email ?? '',
  address: s.address ?? '',
  city: s.city ?? '',
  ice: s.ice ?? '',
  notes: s.notes ?? '',
  logo: s.logo ?? '',
});

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('') || '?';

/** Logo du fournisseur, ou ses initiales s'il n'en a pas */
export function SupplierAvatar({ name, logo, size = 'md' }: { name: string; logo?: string; size?: 'md' | 'lg' }) {
  return (
    <span className={`pur-avatar${size === 'lg' ? ' is-lg' : ''}${logo ? ' has-logo' : ''}`}>
      {logo ? <img src={fileUrl(logo)} alt="" loading="lazy" /> : initialsOf(name)}
    </span>
  );
}

/** Choix du logo : aperçu, envoi (réduit puis enregistré en base64), remplacement, retrait */
function SupplierLogoField({ name, logo, onChange }: { name: string; logo: string; onChange: (logo: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);

  const send = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) return setError('Choisissez une image (PNG, JPG, WebP ou GIF).');
    setBusy(true);
    setError(null);
    try {
      const { url } = await api.upload(file, 'suppliers');
      onChange(url);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  return (
    <div
      className={`sup-logo-field${over ? ' is-over' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        void send(e.dataTransfer.files[0]);
      }}
    >
      <button type="button" className="sup-logo-preview" onClick={() => input.current?.click()} disabled={busy} title="Choisir un logo">
        {busy ? (
          <Spinner size="sm" />
        ) : logo ? (
          <img src={fileUrl(logo)} alt={`Logo de ${name || 'ce fournisseur'}`} />
        ) : (
          <span className="sup-logo-initials">{name.trim() ? initialsOf(name) : <i className="bi bi-image" />}</span>
        )}
      </button>
      <div className="sup-logo-text">
        <strong>Logo ou image</strong>
        <small>PNG, JPG ou WebP · glissez-déposez ou choisissez un fichier. Sans logo, les initiales s’affichent.</small>
        <div className="sup-logo-actions">
          <button type="button" className="espace-btn espace-btn-ghost" onClick={() => input.current?.click()} disabled={busy}>
            <i className="bi bi-upload" /> {logo ? 'Remplacer' : 'Ajouter un logo'}
          </button>
          {logo && (
            <button type="button" className="sup-logo-remove" onClick={() => onChange('')} disabled={busy}>
              <i className="bi bi-trash3" /> Retirer
            </button>
          )}
        </div>
        {error && (
          <span className="sup-logo-error">
            <i className="bi bi-exclamation-circle" /> {error}
          </span>
        )}
      </div>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={(e) => void send(e.target.files?.[0])} />
    </div>
  );
}

/** Champs d'un fournisseur, partagés par sa fiche et par la saisie rapide dans un achat */
export function SupplierFields({ draft, onChange, autoFocus }: { draft: SupplierDraft; onChange: (d: SupplierDraft) => void; autoFocus?: boolean }) {
  const set = (k: keyof SupplierDraft) => (e: { target: { value: string } }) => onChange({ ...draft, [k]: e.target.value });
  return (
    <div className="pur-fields">
      <div className="pur-field is-wide">
        <SupplierLogoField name={draft.name} logo={draft.logo ?? ''} onChange={(logo) => onChange({ ...draft, logo })} />
      </div>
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
          {draft.logo ? (
            <span className="optm-head-icon sup-head-logo">
              <img src={fileUrl(draft.logo)} alt="" />
            </span>
          ) : (
            <span className="optm-head-icon pur-head-icon">
              <i className="bi bi-truck" />
            </span>
          )}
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
