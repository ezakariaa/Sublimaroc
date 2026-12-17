import { useState, type FormEvent } from 'react';
import { Alert, Button, Card, Col, Container, Form, Row, Spinner } from 'react-bootstrap';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { MOROCCAN_CITIES } from '../lib/cities';
import { formatPrice } from '../lib/format';
import type { Order } from '../lib/types';

export default function CheckoutPage() {
  const cart = useCart();
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: profile?.displayName ?? user?.displayName ?? '',
    phone: profile?.phone ?? '',
    email: user?.email ?? '',
    city: profile?.city ?? '',
    address: profile?.address ?? '',
    note: '',
    paymentMethod: 'cod' as 'cod' | 'transfer',
  });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (cart.items.length === 0) return <Navigate to="/panier" replace />;

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSending(true);
    setError(null);
    try {
      const order = await api.post<Order>('/orders', {
        items: cart.items.map((i) => ({
          productId: i.productId,
          qty: i.qty,
          options: i.options,
          customText: i.customText,
          customImageUrl: i.customImageUrl,
        })),
        customer: { name: form.name, phone: form.phone, email: form.email, city: form.city, address: form.address },
        note: form.note || undefined,
        paymentMethod: form.paymentMethod,
      });
      cart.clear();
      navigate(`/commande/confirmation/${order.number}`, { state: { order } });
    } catch (err) {
      setError((err as Error).message);
      setSending(false);
    }
  };

  return (
    <>
      <PageHeader title="Finaliser ma commande" crumbs={[{ label: 'Panier', to: '/panier' }, { label: 'Commande' }]} />
      <Container>
        <Form onSubmit={onSubmit}>
          <Row className="g-4">
            <Col lg={7}>
              <Card className="border-0 shadow-sm mb-4">
                <Card.Body>
                  <h5 className="fw-bold mb-3">
                    <i className="bi bi-geo-alt me-2 text-primary" />
                    Informations de livraison
                  </h5>
                  {!user && (
                    <p className="small text-muted">
                      Commande sans compte. <Link to="/connexion">Connectez-vous</Link> pour retrouver vos commandes.
                    </p>
                  )}
                  <Row className="g-3">
                    <Col md={6}>
                      <Form.Label>Nom complet *</Form.Label>
                      <Form.Control required value={form.name} onChange={set('name')} autoComplete="name" />
                    </Col>
                    <Col md={6}>
                      <Form.Label>Téléphone *</Form.Label>
                      <Form.Control
                        required
                        type="tel"
                        placeholder="06 12 34 56 78"
                        value={form.phone}
                        onChange={set('phone')}
                        autoComplete="tel"
                      />
                    </Col>
                    <Col md={6}>
                      <Form.Label>E-mail (optionnel)</Form.Label>
                      <Form.Control type="email" value={form.email} onChange={set('email')} autoComplete="email" />
                    </Col>
                    <Col md={6}>
                      <Form.Label>Ville *</Form.Label>
                      <Form.Select required value={form.city} onChange={set('city')}>
                        <option value="">Choisir…</option>
                        {MOROCCAN_CITIES.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </Form.Select>
                    </Col>
                    <Col md={12}>
                      <Form.Label>Adresse complète *</Form.Label>
                      <Form.Control
                        required
                        as="textarea"
                        rows={2}
                        placeholder="Quartier, rue, n°, étage…"
                        value={form.address}
                        onChange={set('address')}
                      />
                    </Col>
                    <Col md={12}>
                      <Form.Label>Note pour l’atelier (optionnel)</Form.Label>
                      <Form.Control
                        as="textarea"
                        rows={2}
                        placeholder="Précisions sur la personnalisation, date souhaitée…"
                        value={form.note}
                        onChange={set('note')}
                      />
                    </Col>
                  </Row>
                </Card.Body>
              </Card>
              <Card className="border-0 shadow-sm">
                <Card.Body>
                  <h5 className="fw-bold mb-3">
                    <i className="bi bi-wallet2 me-2 text-primary" />
                    Paiement
                  </h5>
                  <Form.Check
                    type="radio"
                    id="pay-cod"
                    name="pay"
                    className="mb-2"
                    checked={form.paymentMethod === 'cod'}
                    onChange={() => setForm({ ...form, paymentMethod: 'cod' })}
                    label={
                      <>
                        <strong>Paiement à la livraison</strong>
                        <div className="small text-muted">Payez en espèces à la réception de votre colis.</div>
                      </>
                    }
                  />
                  <Form.Check
                    type="radio"
                    id="pay-transfer"
                    name="pay"
                    checked={form.paymentMethod === 'transfer'}
                    onChange={() => setForm({ ...form, paymentMethod: 'transfer' })}
                    label={
                      <>
                        <strong>Virement bancaire</strong>
                        <div className="small text-muted">Le RIB vous est communiqué lors de la confirmation.</div>
                      </>
                    }
                  />
                </Card.Body>
              </Card>
            </Col>
            <Col lg={5}>
              <Card className="border-0 shadow-sm position-sticky" style={{ top: 130 }}>
                <Card.Body>
                  <h5 className="fw-bold mb-3">Votre commande</h5>
                  {cart.items.map((i) => (
                    <div key={i.key} className="d-flex justify-content-between small mb-2 gap-2">
                      <span>
                        {i.name} <span className="text-muted">× {i.qty}</span>
                        {Object.values(i.options).length > 0 && (
                          <div className="text-muted">{Object.values(i.options).join(' · ')}</div>
                        )}
                      </span>
                      <span className="text-nowrap">{formatPrice(cart.unitPriceOf(i) * i.qty)}</span>
                    </div>
                  ))}
                  <hr />
                  <div className="d-flex justify-content-between mb-1">
                    <span>Sous-total</span>
                    <span>{formatPrice(cart.subtotal)}</span>
                  </div>
                  <div className="d-flex justify-content-between mb-1">
                    <span>Livraison</span>
                    <span>{cart.shipping ? formatPrice(cart.shipping) : 'Gratuite'}</span>
                  </div>
                  <div className="d-flex justify-content-between fw-bold fs-5 mt-2">
                    <span>Total</span>
                    <span>{formatPrice(cart.total)}</span>
                  </div>
                  {error && (
                    <Alert variant="danger" className="mt-3 mb-0 small">
                      {error}
                    </Alert>
                  )}
                  <Button type="submit" size="lg" className="w-100 mt-3" disabled={sending}>
                    {sending ? <Spinner size="sm" animation="border" /> : <i className="bi bi-check2-circle me-2" />}
                    Confirmer la commande
                  </Button>
                  <p className="small text-muted text-center mt-2 mb-0">
                    Nous vous appelons pour valider la personnalisation avant production.
                  </p>
                </Card.Body>
              </Card>
            </Col>
          </Row>
        </Form>
      </Container>
    </>
  );
}
