import { useState, type FormEvent } from 'react';
import { Alert, Button, Col, Form, Row, Spinner } from 'react-bootstrap';
import { api } from '../lib/api';
import { MOROCCAN_CITIES } from '../lib/cities';
import { SERVICE_LABELS, whatsappLink } from '../lib/format';
import type { QuoteService } from '../lib/types';
import { useAuth } from '../context/AuthContext';
import { useMeta } from '../context/MetaContext';
import FileDropzone from './FileDropzone';

interface Props {
  service?: QuoteService;
  /** catégorie d'où vient la demande (affichée et enregistrée avec le devis) */
  category?: string;
  lockService?: boolean;
  /** Fichiers déjà choisis ailleurs (ex : STL analysé) */
  presetFiles?: File[];
  specs?: Record<string, string | number>;
  estimate?: number;
  defaultQuantity?: number;
  defaultDetails?: string;
  submitLabel?: string;
}

const ACCEPT = '.png,.jpg,.jpeg,.webp,.svg,.pdf,.ai,.eps,.psd,.stl,.obj,.3mf,.step,.stp';

export default function QuoteForm({
  service = 'autre',
  category,
  lockService,
  presetFiles = [],
  specs,
  estimate,
  defaultQuantity = 1,
  defaultDetails = '',
  submitLabel = 'Envoyer ma demande',
}: Props) {
  const { user } = useAuth();
  const meta = useMeta();
  const [form, setForm] = useState({
    service,
    name: user?.displayName ?? '',
    phone: '',
    email: user?.email ?? '',
    city: '',
    quantity: defaultQuantity,
    details: defaultDetails,
  });
  const [extraFiles, setExtraFiles] = useState<File[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSending(true);
    try {
      const all = [...presetFiles, ...extraFiles];
      const files = await Promise.all(all.map((f) => api.upload(f, 'quotes')));
      const res = await api.post<{ number: string }>('/quotes', {
        ...form,
        service: lockService ? service : form.service,
        quantity: Number(form.quantity),
        files,
        specs,
        estimate,
        category,
      });
      setDone(res.number);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSending(false);
    }
  };

  if (done) {
    return (
      <Alert variant="success" className="mb-0">
        <Alert.Heading className="h5">
          <i className="bi bi-check-circle me-2" />
          Demande envoyée ! Référence <strong>{done}</strong>
        </Alert.Heading>
        <p className="mb-2">Notre équipe vous recontacte sous 24h (jours ouvrables) avec un devis détaillé.</p>
        <a
          className="btn btn-success btn-sm"
          href={whatsappLink(meta.whatsapp, `Bonjour, je viens d'envoyer la demande de devis ${done}.`)}
          target="_blank"
          rel="noreferrer"
        >
          <i className="bi bi-whatsapp me-1" />
          Accélérer via WhatsApp
        </a>
      </Alert>
    );
  }

  return (
    <Form onSubmit={onSubmit}>
      <Row className="g-3">
        {category && (
          <Col md={12}>
            <div className="quote-category">
              <i className="bi bi-tag" /> Catégorie : <strong>{category}</strong>
            </div>
          </Col>
        )}
        {!lockService && (
          <Col md={12}>
            <Form.Label>Service</Form.Label>
            <Form.Select value={form.service} onChange={set('service')}>
              {Object.entries(SERVICE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Form.Select>
          </Col>
        )}
        <Col md={6}>
          <Form.Label>Nom complet *</Form.Label>
          <Form.Control required value={form.name} onChange={set('name')} />
        </Col>
        <Col md={6}>
          <Form.Label>Téléphone / WhatsApp *</Form.Label>
          <Form.Control required type="tel" placeholder="06 12 34 56 78" value={form.phone} onChange={set('phone')} />
        </Col>
        <Col md={12}>
          <Form.Label>E-mail</Form.Label>
          <Form.Control type="email" value={form.email} onChange={set('email')} />
        </Col>
        <Col md={8}>
          <Form.Label>Ville</Form.Label>
          <Form.Select value={form.city} onChange={set('city')}>
            <option value="">—</option>
            {MOROCCAN_CITIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Form.Select>
        </Col>
        <Col md={4}>
          <Form.Label>Quantité</Form.Label>
          <Form.Control type="number" min={1} value={form.quantity} onChange={set('quantity')} />
        </Col>
        <Col md={12}>
          <Form.Label>Votre besoin *</Form.Label>
          <Form.Control
            as="textarea"
            rows={4}
            required
            placeholder="Dimensions, matière, couleurs, délai souhaité…"
            value={form.details}
            onChange={set('details')}
          />
        </Col>
        <Col md={12}>
          <Form.Label>Fichiers (logo, maquette, modèle 3D…)</Form.Label>
          <FileDropzone
            multiple
            accept={ACCEPT}
            hint="PNG, PDF, AI, STL… 50 Mo max"
            label="Ajoutez vos fichiers"
            onFiles={(f) => setExtraFiles((prev) => [...prev, ...f].slice(0, 10))}
          />
          {[...presetFiles, ...extraFiles].length > 0 && (
            <ul className="list-unstyled small mt-2 mb-0">
              {presetFiles.map((f) => (
                <li key={`p-${f.name}`}>
                  <i className="bi bi-paperclip me-1" />
                  {f.name}
                </li>
              ))}
              {extraFiles.map((f, i) => (
                <li key={`${f.name}-${i}`}>
                  <i className="bi bi-paperclip me-1" />
                  {f.name}
                  <Button
                    variant="link"
                    size="sm"
                    className="text-danger p-0 ms-2"
                    onClick={() => setExtraFiles(extraFiles.filter((_, j) => j !== i))}
                  >
                    retirer
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Col>
      </Row>
      {error && (
        <Alert variant="danger" className="mt-3 mb-0">
          {error}
        </Alert>
      )}
      <Button type="submit" size="lg" className="mt-4 w-100" disabled={sending}>
        {sending ? <Spinner size="sm" animation="border" /> : <i className="bi bi-send me-2" />}
        {submitLabel}
      </Button>
    </Form>
  );
}
