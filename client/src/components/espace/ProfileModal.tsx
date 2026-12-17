import { useState, type FormEvent, type ReactNode } from 'react';
import { Alert, Form, Modal, Spinner } from 'react-bootstrap';
import { useAuth } from '../../context/AuthContext';
import { MOROCCAN_CITIES } from '../../lib/cities';
import type { UserProfile } from '../../lib/types';

function Section({ icon, title, text, children }: { icon: string; title: string; text: string; children: ReactNode }) {
  return (
    <div className="profile-section">
      <div className="profile-section-head">
        <span className="profile-section-icon">
          <i className={`bi ${icon}`} />
        </span>
        <div>
          <h3>{title}</h3>
          <p>{text}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

/** Modale « Modifier mon profil » : cartes Identité / Contact / Adresse de livraison */
export default function ProfileModal({ show, onClose, profile }: { show: boolean; onClose: () => void; profile: UserProfile }) {
  const { saveProfile } = useAuth();
  const [form, setForm] = useState({
    displayName: profile.displayName ?? '',
    phone: profile.phone ?? '',
    city: profile.city ?? '',
    address: profile.address ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await saveProfile({
        displayName: form.displayName.trim(),
        phone: form.phone.trim(),
        city: form.city,
        address: form.address.trim(),
      });
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal show={show} onHide={saving ? undefined : onClose} centered size="lg" className="profile-modal">
      <Form onSubmit={onSubmit}>
        <Modal.Header closeButton>
          <Modal.Title className="fw-bold">Modifier mon profil</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Section icon="bi-person" title="Identité" text="Votre nom tel qu’il apparaîtra sur vos commandes.">
            <div className="profile-grid">
              <label className="profile-field">
                <span>Nom complet</span>
                <Form.Control value={form.displayName} onChange={set('displayName')} autoComplete="name" />
              </label>
              <label className="profile-field">
                <span>E-mail</span>
                <Form.Control value={profile.email} disabled />
              </label>
            </div>
          </Section>
          <Section icon="bi-telephone" title="Contact" text="Pour confirmer vos commandes par téléphone ou WhatsApp.">
            <label className="profile-field">
              <span>Téléphone</span>
              <Form.Control type="tel" placeholder="06 12 34 56 78" value={form.phone} onChange={set('phone')} autoComplete="tel" />
            </label>
          </Section>
          <Section icon="bi-geo-alt" title="Adresse de livraison" text="Pré-remplie automatiquement lors de vos commandes.">
            <div className="profile-grid">
              <label className="profile-field">
                <span>Ville</span>
                <Form.Select value={form.city} onChange={set('city')}>
                  <option value="">Choisir…</option>
                  {MOROCCAN_CITIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </Form.Select>
              </label>
              <label className="profile-field">
                <span>Adresse</span>
                <Form.Control placeholder="Quartier, rue, n°…" value={form.address} onChange={set('address')} autoComplete="street-address" />
              </label>
            </div>
          </Section>
          {error && <Alert variant="danger" className="mt-3 mb-0 py-2">{error}</Alert>}
        </Modal.Body>
        <Modal.Footer>
          <button type="button" className="espace-btn espace-btn-ghost" onClick={onClose} disabled={saving}>
            Annuler
          </button>
          <button type="submit" className="espace-btn espace-btn-primary" disabled={saving}>
            {saving && <Spinner size="sm" animation="border" />}
            Enregistrer
          </button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
