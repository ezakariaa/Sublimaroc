import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Spinner } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useMeta } from '../context/MetaContext';
import { api } from '../lib/api';
import { MOROCCAN_CITIES } from '../lib/cities';
import { formatPrice } from '../lib/format';
import { useFetch } from '../lib/hooks';
import { DEFAULT_PAYMENT_METHODS } from '../lib/payment';
import { normalizeCity, shippingQuote } from '../lib/shipping';
import CityPicker from './CityPicker';
import type { Carrier, Order, PaymentMethod } from '../lib/types';

/**
 * Commande en une colonne, à droite du panier :
 * 1. informations personnelles, 2. transporteur et prix de livraison, 3. paiement.
 * Les prix sont recalculés par le serveur à l'envoi.
 */
export default function CheckoutPanel({ onPlaced }: { onPlaced: () => void }) {
  const cart = useCart();
  const meta = useMeta();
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
  const [carrierId, setCarrierId] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  // le profil arrive parfois après le premier affichage : on complète les champs encore vides
  useEffect(() => {
    setForm((f) => ({
      ...f,
      name: f.name || profile?.displayName || user?.displayName || '',
      phone: f.phone || profile?.phone || '',
      email: f.email || user?.email || '',
      city: f.city || profile?.city || '',
      address: f.address || profile?.address || '',
    }));
  }, [profile, user]);

  const payments = useFetch<PaymentMethod[]>('/payment-methods');
  const paymentOptions = payments.data?.length ? payments.data : DEFAULT_PAYMENT_METHODS;
  const paymentId = paymentOptions.some((m) => m.id === form.paymentMethod) ? form.paymentMethod : paymentOptions[0].id;

  const carriers = useFetch<Carrier[]>('/carriers');
  const activeCarriers = useMemo(() => carriers.data ?? [], [carriers.data]);
  const hasCarriers = activeCarriers.length > 0;

  // Villes suggérées : la liste du site + celles des zones des transporteurs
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
    return list.sort((a, b) => a.localeCompare(b, 'fr'));
  }, [activeCarriers]);

  const cityKnown = useMemo(() => cityOptions.some((c) => normalizeCity(c) === normalizeCity(form.city)), [cityOptions, form.city]);

  const shipOptions = useMemo(
    () =>
      activeCarriers
        .map((c) => ({ carrier: c, quote: shippingQuote(c, form.city, cart.subtotal) }))
        // dans l'ordre choisi dans l'admin (glisser-déposer)
        .filter((o): o is { carrier: Carrier; quote: NonNullable<ReturnType<typeof shippingQuote>> } => o.quote !== null),
    [activeCarriers, form.city, cart.subtotal],
  );

  // Le transporteur choisi doit desservir la ville ; sinon, on retire le choix
  useEffect(() => {
    if (carrierId && !shipOptions.some((o) => o.carrier.id === carrierId)) setCarrierId('');
  }, [shipOptions, carrierId]);

  const chosen = shipOptions.find((o) => o.carrier.id === carrierId);
  const shipping = hasCarriers ? (chosen ? chosen.quote.price : null) : cart.shipping;
  const total = cart.subtotal + (shipping ?? 0);
  const remaining = meta.freeShippingThreshold - cart.subtotal;

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!formRef.current?.reportValidity()) return;
    if (hasCarriers && !chosen) {
      setError(shipOptions.length ? 'Choisissez un transporteur.' : 'Indiquez une ville desservie pour choisir un transporteur.');
      return;
    }
    // ville écrite comme dans la liste (« khouribga » → « Khouribga »)
    const cityName = cityOptions.find((c) => normalizeCity(c) === normalizeCity(form.city)) ?? form.city.trim();
    setSending(true);
    try {
      const order = await api.post<Order>('/orders', {
        items: cart.items.map((i) => ({
          productId: i.productId,
          qty: i.qty,
          options: i.options,
          customText: i.customText,
          customImageUrl: i.customImageUrl,
        })),
        customer: { name: form.name, phone: form.phone, email: form.email, city: cityName, address: form.address },
        note: form.note || undefined,
        paymentMethod: paymentId,
        carrierId: hasCarriers ? carrierId : undefined,
      });
      // la page panier ne doit pas afficher « panier vide » avant la confirmation
      onPlaced();
      navigate(`/commande/confirmation/${order.number}`, { state: { order } });
      cart.clear();
    } catch (err) {
      setError((err as Error).message);
      setSending(false);
    }
  };

  const loading = carriers.loading || payments.loading;

  return (
    <form ref={formRef} className="co-panel" onSubmit={onSubmit} noValidate id="commande">
      {/* 1. Informations personnelles */}
      <section className="co-section">
        <h2 className="co-title">
          <span className="co-step">1</span> Informations personnelles
        </h2>
        {!user && (
          <p className="co-hint">
            Commande sans compte possible. <Link to="/connexion">Connectez-vous</Link> pour retrouver vos commandes.
          </p>
        )}
        <label className="co-field">
          <span>Nom complet</span>
          <input className="form-control" required value={form.name} onChange={set('name')} autoComplete="name" placeholder="Prénom et nom" />
        </label>
        <div className="co-row">
          <label className="co-field">
            <span>
              E-mail <small>facultatif</small>
            </span>
            <input className="form-control" type="email" value={form.email} onChange={set('email')} autoComplete="email" placeholder="vous@exemple.ma" />
          </label>
          <label className="co-field">
            <span>Téléphone</span>
            <input
              className="form-control"
              required
              type="tel"
              inputMode="tel"
              value={form.phone}
              onChange={set('phone')}
              autoComplete="tel"
              placeholder="06 12 34 56 78"
            />
          </label>
        </div>
        <label className="co-field">
          <span>Adresse de livraison</span>
          <textarea
            className="form-control"
            required
            rows={2}
            value={form.address}
            onChange={set('address')}
            autoComplete="street-address"
            placeholder="Quartier, rue, n°, étage…"
          />
        </label>
        <div className="co-field">
          <span>Ville</span>
          <CityPicker
            value={form.city}
            onChange={(city) => setForm((f) => ({ ...f, city }))}
            cities={cityOptions}
            mainCities={MOROCCAN_CITIES}
            carriers={activeCarriers}
            subtotal={cart.subtotal}
          />
        </div>
      </section>

      {/* 2. Transporteur */}
      <section className="co-section">
        <h2 className="co-title">
          <span className="co-step">2</span> Transporteur et prix de livraison
        </h2>
        {loading ? (
          <div className="co-note">
            <Spinner size="sm" /> Chargement des transporteurs…
          </div>
        ) : !hasCarriers ? (
          <div className="co-note">
            <i className="bi bi-truck" />
            <span>
              Livraison partout au Maroc : <strong>{cart.shipping ? formatPrice(cart.shipping) : 'offerte'}</strong>
              {cart.shipping > 0 && remaining > 0 && <> · offerte dès {formatPrice(meta.freeShippingThreshold)} d’achat</>}
            </span>
          </div>
        ) : !form.city.trim() ? (
          <div className="co-note">
            <i className="bi bi-geo-alt" /> Indiquez votre ville pour voir les transporteurs, leurs prix et leurs délais.
          </div>
        ) : shipOptions.length === 0 && !cityKnown ? (
          <div className="co-note">
            <i className="bi bi-hand-index" /> Choisissez votre ville dans la liste pour voir les transporteurs.
          </div>
        ) : shipOptions.length === 0 ? (
          <div className="co-note is-warn">
            <i className="bi bi-exclamation-triangle" />
            <span>
              Aucun transporteur ne livre automatiquement à <strong>{form.city}</strong>. Vérifiez l’orthographe ou{' '}
              <Link to="/contact">contactez-nous</Link>.
            </span>
          </div>
        ) : (
          <>
            <div className="co-choices" role="radiogroup" aria-label="Transporteur">
              {shipOptions.map(({ carrier, quote }) => (
                <label key={carrier.id} className={`co-choice${carrierId === carrier.id ? ' is-checked' : ''}`}>
                  <input type="radio" name="carrier" checked={carrierId === carrier.id} onChange={() => {
                      setCarrierId(carrier.id);
                      setError(null);
                    }} />
                  <span className="co-radio" />
                  <span className="co-choice-body">
                    <strong>{carrier.name}</strong>
                    {quote.delay && <small>Délai : {quote.delay}</small>}
                    {!quote.free && carrier.freeFrom !== null && <small>Offerte dès {formatPrice(carrier.freeFrom)} d’achat</small>}
                  </span>
                  <span className={`co-price${quote.price === 0 ? ' is-free' : ''}`}>
                    {quote.free && quote.zonePrice > 0 && <del>{formatPrice(quote.zonePrice)}</del>}
                    {quote.price === 0 ? 'Offerte' : formatPrice(quote.price)}
                  </span>
                </label>
              ))}
            </div>
            {!chosen && <div className="co-note is-info">Choisissez un transporteur.</div>}
          </>
        )}
      </section>

      {/* 3. Paiement */}
      <section className="co-section">
        <h2 className="co-title">
          <span className="co-step">3</span> Paiement
        </h2>
        <div className="co-choices" role="radiogroup" aria-label="Mode de paiement">
          {paymentOptions.map((m) => (
            <label key={m.id} className={`co-choice${paymentId === m.id ? ' is-checked' : ''}`}>
              <input type="radio" name="payment" checked={paymentId === m.id} onChange={() => setForm((f) => ({ ...f, paymentMethod: m.id }))} />
              <span className="co-radio" />
              <span className="co-choice-icon">
                <i className={`bi ${m.icon}`} />
              </span>
              <span className="co-choice-body">
                <strong>{m.name}</strong>
                {m.description && <small>{m.description}</small>}
              </span>
            </label>
          ))}
        </div>

        <label className="co-field mt-3">
          <span>
            Note ou commentaire <small>facultatif</small>
          </span>
          <textarea
            className="form-control"
            rows={2}
            maxLength={1000}
            value={form.note}
            onChange={set('note')}
            placeholder="Une précision pour l’atelier ou le livreur ?"
          />
        </label>

        <dl className="co-totals">
          <div>
            <dt>Sous-total</dt>
            <dd>{formatPrice(cart.subtotal)}</dd>
          </div>
          <div>
            <dt>
              Livraison{chosen && <small> · {chosen.carrier.name}</small>}
            </dt>
            <dd>{shipping === null ? <small>à choisir</small> : shipping ? formatPrice(shipping) : 'Offerte'}</dd>
          </div>
        </dl>

        {error && (
          <div className="co-note is-error" role="alert">
            <i className="bi bi-exclamation-circle" /> {error}
          </div>
        )}

        <button type="submit" className="co-submit" disabled={sending || loading}>
          {sending ? <Spinner size="sm" /> : <i className="bi bi-bag-check" />}
          Valider la commande · {formatPrice(total)}
        </button>
        <p className="co-foot">
          <i className="bi bi-shield-check" /> Nous vous appelons pour valider la personnalisation avant la production.
        </p>
      </section>
    </form>
  );
}
