import { useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  Col,
  Form,
  Modal,
  Row,
  Table,
} from "react-bootstrap";
import Loading from "../../components/Loading";
import { api, fileUrl, openStoredFile } from "../../lib/api";
import { useFetch } from "../../lib/hooks";
import {
  formatDate,
  formatPrice,
  QUOTE_STATUS,
  SERVICE_LABELS,
  whatsappLink,
} from "../../lib/format";
import type { Quote, QuoteStatus } from "../../lib/types";

export default function AdminQuotes() {
  const { data, loading, error, reload } = useFetch<Quote[]>("/quotes");
  const [selected, setSelected] = useState<Quote | null>(null);

  return (
    <>
      <h1 className="h3 fw-bold mb-4">Demandes de devis & messages</h1>
      {error && <Alert variant="danger">{error}</Alert>}
      <Card className="stat-card">
        {loading ? (
          <Loading />
        ) : (
          <Table hover responsive className="mb-0 align-middle small">
            <thead className="table-light">
              <tr>
                <th>N°</th>
                <th>Date</th>
                <th>Service</th>
                <th>Client</th>
                <th>Qté</th>
                <th>Estimation</th>
                <th>Statut</th>
              </tr>
            </thead>
            <tbody>
              {data?.map((q) => (
                <tr key={q.id} role="button" onClick={() => setSelected(q)}>
                  <td className="fw-semibold">{q.number}</td>
                  <td>{formatDate(q.createdAt, true)}</td>
                  <td>
                    {SERVICE_LABELS[q.service]}
                    {q.category && (
                      <div className="text-muted small">{q.category}</div>
                    )}
                  </td>
                  <td>
                    {q.name}
                    <div className="text-muted">{q.phone}</div>
                  </td>
                  <td>{q.quantity}</td>
                  <td>
                    {q.quotedPrice != null
                      ? formatPrice(q.quotedPrice)
                      : q.estimate
                        ? `~${formatPrice(q.estimate)}`
                        : "—"}
                  </td>
                  <td>
                    <Badge bg={QUOTE_STATUS[q.status].bg}>
                      {QUOTE_STATUS[q.status].label}
                    </Badge>
                  </td>
                </tr>
              ))}
              {data?.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center text-muted py-4">
                    Aucune demande.
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
        )}
      </Card>
      {selected && (
        <QuoteModal
          quote={selected}
          onClose={() => setSelected(null)}
          onUpdated={() => {
            setSelected(null);
            reload();
          }}
        />
      )}
    </>
  );
}

function QuoteModal({
  quote,
  onClose,
  onUpdated,
}: {
  quote: Quote;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const [status, setStatus] = useState<QuoteStatus>(quote.status);
  const [price, setPrice] = useState(quote.quotedPrice?.toString() ?? "");
  const [note, setNote] = useState(quote.adminNote ?? "");
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setError(null);
    try {
      await api.patch(`/quotes/${quote.id}`, {
        status,
        quotedPrice: price ? Number(price) : undefined,
        adminNote: note,
      });
      onUpdated();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const phoneIntl = quote.phone.replace(/^0/, "212").replace(/^\+/, "");
  const waMessage = price
    ? `Bonjour ${quote.name}, voici notre devis ${quote.number} : ${formatPrice(Number(price))} pour ${quote.quantity} pièce(s). Souhaitez-vous valider ?`
    : `Bonjour ${quote.name}, SubliMaroc vous contacte au sujet de votre demande ${quote.number}.`;

  return (
    <Modal show onHide={onClose} size="lg">
      <Modal.Header closeButton>
        <Modal.Title>
          Devis {quote.number}{" "}
          <Badge bg="light" text="dark" className="fs-6">
            {SERVICE_LABELS[quote.service]}
          </Badge>
          {quote.category && (
            <Badge bg="primary" className="fs-6 ms-1">
              {quote.category}
            </Badge>
          )}
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <Row className="g-3 mb-3">
          <Col md={6}>
            <h6 className="fw-bold">Client</h6>
            <div>{quote.name}</div>
            <div>
              <a href={`tel:${quote.phone}`}>{quote.phone}</a>
            </div>
            {quote.email && <div>{quote.email}</div>}
            {quote.city && <div className="text-muted">{quote.city}</div>}
          </Col>
          <Col md={6}>
            <h6 className="fw-bold">Demande</h6>
            <div>Quantité : {quote.quantity}</div>
            {quote.estimate != null && (
              <div>Estimation en ligne : {formatPrice(quote.estimate)}</div>
            )}
            {quote.specs &&
              Object.entries(quote.specs).map(([k, v]) => (
                <div key={k} className="small">
                  <span className="text-muted text-capitalize">{k} :</span> {v}
                </div>
              ))}
          </Col>
        </Row>
        <div
          className="bg-soft rounded-3 p-3 mb-3 small"
          style={{ whiteSpace: "pre-line" }}
        >
          {quote.details}
        </div>
        {quote.files.length > 0 && (
          <>
            <h6 className="fw-bold">Fichiers</h6>
            <ul className="small">
              {quote.files.map((f) => (
                <li key={f.url}>
                  <a
                    href={fileUrl(f.url)}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => {
                      e.preventDefault();
                      void openStoredFile(f.url!);
                    }}
                  >
                    <i className="bi bi-download me-1" />
                    {f.name}
                  </a>
                </li>
              ))}
            </ul>
          </>
        )}
        <Row className="g-2">
          <Col md={4}>
            <Form.Label className="small">Statut</Form.Label>
            <Form.Select
              value={status}
              onChange={(e) => setStatus(e.target.value as QuoteStatus)}
            >
              {(Object.keys(QUOTE_STATUS) as QuoteStatus[]).map((s) => (
                <option key={s} value={s}>
                  {QUOTE_STATUS[s].label}
                </option>
              ))}
            </Form.Select>
          </Col>
          <Col md={4}>
            <Form.Label className="small">Prix proposé (DH)</Form.Label>
            <Form.Control
              type="number"
              min={0}
              step="0.01"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </Col>
          <Col md={12}>
            <Form.Label className="small">Note interne</Form.Label>
            <Form.Control
              as="textarea"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </Col>
        </Row>
        {error && (
          <Alert variant="danger" className="mt-3 mb-0">
            {error}
          </Alert>
        )}
      </Modal.Body>
      <Modal.Footer>
        <a
          className="btn btn-success me-auto"
          href={whatsappLink(phoneIntl, waMessage)}
          target="_blank"
          rel="noreferrer"
        >
          <i className="bi bi-whatsapp me-1" />
          Répondre sur WhatsApp
        </a>
        <Button variant="outline-secondary" onClick={onClose}>
          Fermer
        </Button>
        <Button onClick={save}>Enregistrer</Button>
      </Modal.Footer>
    </Modal>
  );
}
