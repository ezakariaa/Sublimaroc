import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Alert, Button, Card, Col, Container, Form, Row, Spinner } from 'react-bootstrap';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { MOROCCAN_CITIES } from '../lib/cities';
import { formatPrice } from '../lib/format';
import { useFetch } from '../lib/hooks';
import { normalizeCity, shippingQuote } from '../lib/shipping';
import type { Carrier, Order, PaymentMethod } from '../lib/types';
import { DEFAULT_PAYMENT_METHODS } from '../lib/payment';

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
    paymentMethod: '',
  });
  const [sending, setSending] = useState(false);
  // commande envoyée : le panier vidé ne doit pas renvoyer vers /panier avant la confirmation
  const placed = useRef(false);
  const [error, setError] = useState<string | null>(null);

  // Transporteurs : le client choisit parmi ceux qui desservent sa ville
  // Modes de paiement de l'admin ; sans mode configuré : à la livraison ou virement
  const payments = useFetch<PaymentMethod[]>('/payment-methods');
  const paymentOptions = payments.data?.length ? payments.data : DEFAULT_PAYMENT_METHODS;
  const paymentId = paymentOptions.some((m) => m.id === form.paymentMethod) ? form.paymentMethod : paymentOptions[0].id;
  const carriers = useFetch<Carrier[]>('/carriers');
  const activeCarriers = carriers.data ?? [];
  const hasCarriers = activeCarriers.length > 0;
  const [carrierId, setCarrierId] = useState<string>('');

  // Villes proposées : la liste du site + celles des zones des transporteurs, « Autre » à la fin
  const cityOptions = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const c of [...MOROCCAN_CITIES.filter((x) => x !== 'Autre'), ...activeCarriers.flatMap((k) => k.zones.flatMap((z) => z.cities))]) {
      const key = normalizeCity(c);
      if (key && !seen.has(key)) {
        seen.add(key);
        list.push(c);
      }
    }
    return [...list.sort((a, b) => a.localeCompare(b, 'fr')), 'Autre'];
  }, [activeCarriers]);

  const shipOptions = useMemo(
    () =>
      activeCarriers
        .map((c) => ({ carrier: c, quote: shippingQuote(c, form.city, cart.subtotal) }))
        .filter((o): o is { carrier: Carrier; quote: NonNullable<ReturnType<typeof shippingQuote>> } => o.quote !== null)
        .sort((a, b) => a.quote.price - b.quote.price),
    [activeCarriers, form.city, cart.subtotal],
  );

  // Choix par défaut : le moins cher ; on le change si le transporteur ne dessert plus la ville
  useEffect(() => {
    if (!shipOptions.some((o) => o.carrier.id === carrierId)) setCarrierId(shipOptions[0]?.carrier.id ?? '');
  }, [shipOptions, carrierId]);

  const chosen = shipOptions.find((o) => o.carrier.id === carrierId);
  const shipping = hasCarriers ? (chosen ? chosen.quote.price : null) : cart.shipping;
  const total = cart.subtotal + (shipping ?? 0);
  const blocked = carriers.loading || payments.loading || (hasCarriers && !chosen);

  if (cart.items.length === 0 && !placed.current) return <Navigate to="/panier" replace />;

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
        paymentMethod: paymentId,
        carrierId: hasCarriers ? carrierId : undefined,
      });
      placed.current = true;
      navigate(`/commande/confirmation/${order.number}`, { state: { order } });
      cart.clear();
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
                        {cityOptions.map((c) => (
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
              {hasCarriers && (
                <Card className="border-0 shadow-sm mb-4">
                  <Card.Body>
                    <h5 className="fw-bold mb-3">
                      <i className="bi bi-truck me-2 text-primary" />
                      Mode de livraison
                    </h5>
                    {!form.city ? (
                      <p className="ship-hint mb-0">Choisissez votre ville pour voir les transporteurs, les prix et les délais.</p>
                    ) : shipOptions.length === 0 ? (
                      <div className="ship-empty">
                        <i className="bi bi-exclamation-triangle" />
                        <span>
                          Nous ne livrons pas encore automatiquement à <strong>{form.city}</strong>. Vérifiez la ville, ou{' '}
                          <Link to="/contact">contactez-nous</Link> pour organiser la livraison.
                        </span>
                      </div>
                    ) : (
                      <div className="ship-choice" role="radiogroup" aria-label="Mode de livraison">
                        {shipOptions.map(({ carrier, quote }) => (
                          <label key={carrier.id} className={`ship-option${carrierId === carrier.id ? ' is-selected' : ''}`}>
                            <input
                              type="radio"
                              name="carrier"
                              checked={carrierId === carrier.id}
                              onChange={() => setCarrierId(carrier.id)}
                            />
                            <span className="ship-option-icon">
                              <i className="bi bi-truck" />
                            </span>
                            <span className="ship-option-body">
                              <strong>{carrier.name}</strong>
                              <small>
                                {[quote.delay && `Délai : ${quote.delay}`, carrier.description].filter(Boolean).join(' · ') || 'Livraison à domicile'}
                              </small>
                              {!quote.free && carrier.freeFrom !== null && (
                                <small className="d-block">Offerte dès {formatPrice(carrier.freeFrom)} d’achat</small>
                              )}
                            </span>
                            <span className={`ship-option-price${quote.price === 0 ? ' is-free' : ''}`}>
                              {quote.price === 0 ? 'Gratuite' : formatPrice(quote.price)}
                              {quote.free && quote.zonePrice > 0 && <del>{formatPrice(quote.zonePrice)}</del>}
                            </span>
                          </label>
                        ))}
                      </div>
                    )}
                  </Card.Body>
                </Card>
              )}
              <Card className="border-0 shadow-sm">
                <Card.Body>
                  <h5 className="fw-bold mb-3">
                    <i className="bi bi-wallet2 me-2 text-primary" />
                    Paiement
                  </h5>
                  <div className="pay-options" role="radiogroup" aria-label="Mode de paiement">
                    {paymentOptions.map((m) => (
                      <label key={m.id} className={`pay-option${paymentId === m.id ? ' is-checked' : ''}`}>
                        <input
                          type="radio"
                          name="pay"
                          value={m.id}
                          checked={paymentId === m.id}
                          onChange={() => setForm({ ...form, paymentMethod: m.id })}
                        />
                        <span className="pay-option-radio" />
                        <span className="pay-option-icon">
                          <i className={`bi ${m.icon}`} />
                        </span>
                        <span>
                          <strong>{m.name}</strong>
                          {m.description && <small>{m.description}</small>}
                        </span>
                      </label>
                    ))}
                  </div>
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
                    <span>
                      Livraison
                      {chosen && <small className="text-muted d-block">{chosen.carrier.name}</small>}
                    </span>
                    <span>
                      {shipping === null ? (
                        <small className="text-muted">{form.city ? '—' : 'Selon la ville'}</small>
                      ) : shipping ? (
                        formatPrice(shipping)
                      ) : (
                        'Gratuite'
                      )}
                    </span>
                  </div>
                  <div className="d-flex justify-content-between fw-bold fs-5 mt-2">
                    <span>Total</span>
                    <span>{formatPrice(total)}</span>
                  </div>
                  {error && (
                    <Alert variant="danger" className="mt-3 mb-0 small">
                      {error}
                    </Alert>
                  )}
                  <Button type="submit" size="lg" className="w-100 mt-3" disabled={sending || blocked}>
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
