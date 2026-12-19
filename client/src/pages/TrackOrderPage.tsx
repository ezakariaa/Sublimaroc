import { usePageMeta } from '../lib/pageMeta';
import { useState, type FormEvent } from 'react';
import { Alert, Button, Card, Col, Container, Form, Row, Spinner } from 'react-bootstrap';
import { useSearchParams } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import OrderTimeline from '../components/OrderTimeline';
import { api } from '../lib/api';
import { formatDate, formatPrice } from '../lib/format';
import type { Order } from '../lib/types';

export default function TrackOrderPage() {
  usePageMeta('Suivi de commande', 'Suivez votre commande SubliMaroc avec son numéro.');
  const [params] = useSearchParams();
  const [number, setNumber] = useState(params.get('number') ?? '');
  const [phone, setPhone] = useState('');
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setOrder(null);
    try {
      setOrder(await api.get<Order>(`/orders/track?number=${encodeURIComponent(number)}&phone=${encodeURIComponent(phone)}`));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <PageHeader title="Suivre ma commande" subtitle="Entrez votre numéro de commande et votre téléphone." crumbs={[{ label: 'Suivi' }]} />
      <Container style={{ maxWidth: 820 }}>
        <Form onSubmit={onSubmit}>
          <Row className="g-2 align-items-end">
            <Col md={5}>
              <Form.Label>N° de commande</Form.Label>
              <Form.Control required placeholder="SM2600001" value={number} onChange={(e) => setNumber(e.target.value)} />
            </Col>
            <Col md={4}>
              <Form.Label>Téléphone</Form.Label>
              <Form.Control required type="tel" placeholder="06…" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </Col>
            <Col md={3}>
              <Button type="submit" className="w-100" disabled={loading}>
                {loading ? <Spinner size="sm" animation="border" /> : 'Rechercher'}
              </Button>
            </Col>
          </Row>
        </Form>
        {error && <Alert variant="danger" className="mt-4">{error}</Alert>}
        {order && (
          <Card className="border-0 shadow-sm mt-4">
            <Card.Body>
              <div className="d-flex justify-content-between flex-wrap mb-4">
                <div>
                  <div className="fw-bold">Commande {order.number}</div>
                  <div className="small text-muted">Passée le {formatDate(order.createdAt, true)}</div>
                </div>
                <div className="fw-bold fs-5">{formatPrice(order.total)}</div>
              </div>
              <OrderTimeline order={order} />
              <hr />
              {order.items.map((i, idx) => (
                <div key={idx} className="d-flex justify-content-between small mb-1">
                  <span>
                    {i.name} × {i.qty}
                  </span>
                  <span>{formatPrice(i.lineTotal)}</span>
                </div>
              ))}
            </Card.Body>
          </Card>
        )}
      </Container>
    </>
  );
}
