import { useState, type FormEvent } from 'react';
import { Modal, Spinner } from 'react-bootstrap';
import { api } from '../../lib/api';
import { PAYMENT_KINDS } from '../../lib/payment';
import type { PaymentKind, PaymentMethod } from '../../lib/types';

const ICONS = [
  'bi-cash-coin',
  'bi-cash-stack',
  'bi-bank',
  'bi-building',
  'bi-credit-card',
  'bi-credit-card-2-front',
  'bi-phone',
  'bi-qr-code',
  'bi-wallet2',
  'bi-shop',
  'bi-envelope-paper',
  'bi-coin',
];

interface Draft {
  name: string;
  description: string;
  kind: PaymentKind;
  icon: string;
  instructions: string;
  active: boolean;
}

const toDraft = (m: PaymentMethod | null): Draft =>
  m
    ? { name: m.name, description: m.description, kind: m.kind, icon: m.icon, instructions: m.instructions, active: m.active }
    : { name: '', description: '', kind: 'transfer', icon: 'bi-bank', instructions: '', active: true };

const INSTRUCTION_EXAMPLES: Record<PaymentKind, string> = {
  cod: 'ex : Préparez le montant exact, le livreur n’a pas toujours de monnaie.',
  transfer:
    'ex : Banque : CIH Bank\nTitulaire : SubliMaroc\nRIB : 230 000 0000000000000000 00\nIndiquez le numéro de commande dans le libellé, puis envoyez le reçu sur WhatsApp.',
  other: 'ex : Envoyez le montant par Cash Plus au nom de … (CIN …), puis le code de retrait sur WhatsApp.',
};

/** Fenêtre d'ajout / modification d'un mode de paiement */
export default function PaymentFormModal({
  method,
  nextOrder,
  onClose,
  onSaved,
}: {
  method: PaymentMethod | null;
  nextOrder: number;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [draft, setDraft] = useState<Draft>(() => toDraft(method));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const chooseKind = (kind: PaymentKind) =>
    setDraft((d) => ({
      ...d,
      kind,
      // l'icône suit le type tant qu'elle n'a pas été choisie à la main
      icon: Object.values(PAYMENT_KINDS).some((k) => k.icon === d.icon) ? PAYMENT_KINDS[kind].icon : d.icon,
    }));

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!draft.name.trim()) return setError('Donnez un nom au mode de paiement.');
    const body = {
      name: draft.name.trim(),
      description: draft.description.trim(),
      kind: draft.kind,
      icon: draft.icon,
      instructions: draft.instructions.trim(),
      active: draft.active,
      order: method?.order ?? nextOrder,
    };
    setSaving(true);
    try {
      if (method) await api.put(`/payment-methods/${method.id}`, body);
      else await api.post('/payment-methods', body);
      onSaved(method ? `Mode de paiement « ${body.name} » mis à jour.` : `Mode de paiement « ${body.name} » ajouté.`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal show onHide={onClose} centered scrollable size="lg" dialogClassName="optm-dialog" contentClassName="optm-content">
      <form onSubmit={onSubmit} className="option-modal-form" noValidate>
        <div className="optm-head">
          <span className="optm-head-icon pay-head-icon">
            <i className={`bi ${draft.icon}`} />
          </span>
          <div className="optm-head-text">
            <span className="optm-eyebrow">{method ? 'Modifier le mode de paiement' : 'Nouveau mode de paiement'}</span>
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

          {/* 1. Type */}
          <section className="optm-section">
            <div className="optm-label">
              <span className="optm-step">1</span> Type de paiement
            </div>
            <div className="pay-kinds" role="radiogroup" aria-label="Type de paiement">
              {(Object.keys(PAYMENT_KINDS) as PaymentKind[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={draft.kind === k}
                  className={`pay-kind${draft.kind === k ? ' is-on' : ''}`}
                  onClick={() => chooseKind(k)}
                >
                  <i className={`bi ${PAYMENT_KINDS[k].icon}`} />
                  <strong>{PAYMENT_KINDS[k].label}</strong>
                  <small>{PAYMENT_KINDS[k].hint}</small>
                </button>
              ))}
            </div>
            <p className="optm-hint">
              Le type sert sur la facture : « À payer à la livraison » ou « En attente de paiement ».
            </p>
          </section>

          {/* 2. Affichage */}
          <section className="optm-section">
            <div className="optm-label">
              <span className="optm-step">2</span> Ce que voit le client
            </div>
            <div className="car-grid">
              <label className="car-field car-span-2">
                <span>Nom</span>
                <input
                  className="optm-input optm-input-lg"
                  maxLength={80}
                  placeholder="ex : Virement bancaire, Cash Plus, Paiement à la livraison…"
                  value={draft.name}
                  onChange={(e) => set('name', e.target.value)}
                  autoFocus={!method}
                />
              </label>
              <label className="car-field car-span-2">
                <span>
                  Description <small>facultatif, sous le nom à la commande</small>
                </span>
                <input
                  className="optm-input"
                  maxLength={300}
                  placeholder="ex : Payez en espèces à la réception de votre colis."
                  value={draft.description}
                  onChange={(e) => set('description', e.target.value)}
                />
              </label>
              <div className="car-field car-span-2">
                <span>Icône</span>
                <div className="pay-icons" role="radiogroup" aria-label="Icône">
                  {ICONS.map((icon) => (
                    <button
                      key={icon}
                      type="button"
                      role="radio"
                      aria-checked={draft.icon === icon}
                      aria-label={icon.replace('bi-', '')}
                      className={draft.icon === icon ? 'is-on' : ''}
                      onClick={() => set('icon', icon)}
                    >
                      <i className={`bi ${icon}`} />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="pay-preview" aria-hidden="true">
              <span className="pay-preview-label">Aperçu à la commande</span>
              <div className="pay-option is-checked">
                <span className="pay-option-radio" />
                <span className="pay-option-icon">
                  <i className={`bi ${draft.icon}`} />
                </span>
                <span>
                  <strong>{draft.name.trim() || 'Nom du mode de paiement'}</strong>
                  {draft.description.trim() && <small>{draft.description.trim()}</small>}
                </span>
              </div>
            </div>
          </section>

          {/* 3. Instructions */}
          <section className="optm-section">
            <div className="optm-label">
              <span className="optm-step">3</span> Instructions après la commande <small className="text-muted fw-normal">facultatif</small>
            </div>
            <p className="optm-hint">
              Affichées au client sur la page de confirmation et imprimées sur la facture : RIB, numéro de compte, nom du bénéficiaire…
            </p>
            <textarea
              className="optm-input pay-instructions"
              rows={5}
              maxLength={1500}
              placeholder={INSTRUCTION_EXAMPLES[draft.kind]}
              value={draft.instructions}
              onChange={(e) => set('instructions', e.target.value)}
            />
            <div className="pay-count">{draft.instructions.length} / 1500</div>
          </section>

          {/* 4. Visibilité */}
          <section className="optm-section">
            <div className="optm-label">
              <span className="optm-step">4</span> Visibilité
            </div>
            <div className="car-visibility" role="radiogroup" aria-label="Visibilité">
              <button type="button" role="radio" aria-checked={draft.active} className={draft.active ? 'is-on' : ''} onClick={() => set('active', true)}>
                <i className="bi bi-eye" /> Proposé aux clients
              </button>
              <button type="button" role="radio" aria-checked={!draft.active} className={!draft.active ? 'is-on is-off' : ''} onClick={() => set('active', false)}>
                <i className="bi bi-eye-slash" /> Désactivé
              </button>
            </div>
          </section>
        </Modal.Body>

        <div className="optm-foot">
          <span className="optm-foot-info">
            <i className="bi bi-cloud-check" /> Enregistré dans <code>paymentMethods</code>
          </span>
          <div className="d-flex gap-2">
            <button type="button" className="espace-btn espace-btn-ghost" onClick={onClose}>
              Annuler
            </button>
            <button type="submit" className="espace-btn espace-btn-primary" disabled={saving}>
              {saving ? <Spinner size="sm" /> : <i className="bi bi-check2" />}
              {method ? 'Enregistrer' : 'Ajouter le mode de paiement'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
