import { useState } from 'react';
import { Card, Container } from 'react-bootstrap';
import { InvoicePreview } from '../components/InvoicePreview';
import LinkButton from '../components/LinkButton';
import { useLocation, useParams } from 'react-router-dom';
import { useMeta } from '../context/MetaContext';
import { formatPrice, whatsappLink } from '../lib/format';
import { paymentName } from '../lib/payment';
import type { Order } from '../lib/types';

export default function OrderConfirmationPage() {
  const { number } = useParams();
  const order = (useLocation().state as { order?: Order } | null)?.order;
  const meta = useMeta();
  const [invoice, setInvoice] = useState(false);

  return (
    <Container className="py-5" style={{ maxWidth: 720 }}>
      <div className="text-center mb-4">
        <i className="bi bi-check-circle-fill text-success display-3" />
        <h1 className="h2 fw-bold mt-3">Merci pour votre commande !</h1>
        <p className="text-muted">
          Commande n° <strong>{number}</strong> enregistrée. Nous vous appelons très vite pour la confirmer.
        </p>
      </div>
      {order && (
        <Card className="border-0 shadow-sm mb-4">
          <Card.Body>
            {order.items.map((i) => (
              <div key={`${i.productId}-${JSON.stringify(i.options)}-${i.customText}`} className="d-flex justify-content-between small mb-2">
                <span>
                  {i.name} × {i.qty}
                  {Object.values(i.options).length > 0 && <span className="text-muted"> ({Object.values(i.options).join(', ')})</span>}
                </span>
                <span>{formatPrice(i.lineTotal)}</span>
              </div>
            ))}
            <hr />
            <div className="d-flex justify-content-between small">
              <span>Livraison</span>
              <span>{order.shipping ? formatPrice(order.shipping) : 'Gratuite'}</span>
            </div>
            <div className="d-flex justify-content-between fw-bold fs-5">
              <span>Total à payer</span>
              <span>{formatPrice(order.total)}</span>
            </div>
            <div className="small text-muted mt-2">
              Livraison à {order.customer.city}
              {order.carrier ? ` par ${order.carrier.name}${order.carrier.delay ? ` (${order.carrier.delay})` : ''}` : ''} ·{' '}
              {paymentName(order)}
            </div>
            {order.payment?.instructions && (
              <div className="pay-after">
                <strong>
                  <i className="bi bi-info-circle me-1" /> {order.payment.name} : comment payer
                </strong>
                <p>{order.payment.instructions}</p>
              </div>
            )}
          </Card.Body>
        </Card>
      )}
      <div className="d-grid gap-2 d-sm-flex justify-content-center">
        <a
          className="btn btn-success"
          href={whatsappLink(meta.whatsapp, `Bonjour, je viens de passer la commande ${number}.`)}
          target="_blank"
          rel="noreferrer"
        >
          <i className="bi bi-whatsapp me-1" />
          Confirmer sur WhatsApp
        </a>
        {order && (
          <button type="button" className="btn btn-outline-primary" onClick={() => setInvoice(true)}>
            <i className="bi bi-file-earmark-pdf me-1" />
            Voir la facture
          </button>
        )}
        <LinkButton to={`/suivi?number=${number}`} variant="outline-secondary">
          Suivre ma commande
        </LinkButton>
        <LinkButton to="/boutique" variant="outline-primary">
          Continuer mes achats
        </LinkButton>
      </div>
      <InvoicePreview order={invoice ? order ?? null : null} onHide={() => setInvoice(false)} />
    </Container>
  );
}
