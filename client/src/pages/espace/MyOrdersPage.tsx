import { useState } from 'react';
import { Accordion, Badge } from 'react-bootstrap';
import { Link, Navigate } from 'react-router-dom';
import Loading from '../../components/Loading';
import { InvoicePreview } from '../../components/InvoicePreview';
import OrderTimeline from '../../components/OrderTimeline';
import { EspacePage } from '../../components/espace/EspaceUI';
import { useAuth } from '../../context/AuthContext';
import { useFetch } from '../../lib/hooks';
import { formatDate, formatPrice, ORDER_STATUS } from '../../lib/format';
import { paymentName } from '../../lib/payment';
import type { Order } from '../../lib/types';

export default function MyOrdersPage() {
  const { user, loading } = useAuth();
  const orders = useFetch<Order[]>(user ? '/orders/mine' : null);
  const [invoice, setInvoice] = useState<Order | null>(null);

  if (loading) return <Loading />;
  if (!user) return <Navigate to="/connexion" state={{ from: '/espace/commandes' }} replace />;

  return (
    <EspacePage title="Mes commandes" subtitle="Historique et suivi de vos commandes SubliMaroc." backLabel="Espace Client">
      <div className="espace-panel">
        {orders.loading ? (
          <Loading />
        ) : !orders.data?.length ? (
          <div className="espace-empty">
            <i className="bi bi-receipt" />
            <p className="mt-2">Aucune commande pour le moment.</p>
            <Link to="/boutique" className="espace-btn espace-btn-primary">
              Découvrir la boutique
            </Link>
          </div>
        ) : (
          <Accordion flush>
            {orders.data.map((o) => (
              <Accordion.Item key={o.id} eventKey={o.id}>
                <Accordion.Header>
                  <div className="d-flex justify-content-between w-100 me-3 flex-wrap gap-2">
                    <span>
                      <strong>{o.number}</strong> <span className="text-muted small ms-2">{formatDate(o.createdAt)}</span>
                    </span>
                    <span>
                      <Badge bg={ORDER_STATUS[o.status].bg} className="me-2">
                        {ORDER_STATUS[o.status].label}
                      </Badge>
                      <strong>{formatPrice(o.total)}</strong>
                    </span>
                  </div>
                </Accordion.Header>
                <Accordion.Body>
                  <OrderTimeline order={o} />
                  <hr />
                  {o.items.map((i, idx) => (
                    <div key={idx} className="d-flex justify-content-between small mb-1">
                      <span>
                        {i.name} × {i.qty}
                        {Object.values(i.options).length > 0 && <span className="text-muted"> ({Object.values(i.options).join(', ')})</span>}
                      </span>
                      <span>{formatPrice(i.lineTotal)}</span>
                    </div>
                  ))}
                  <div className="d-flex justify-content-between small text-muted mt-2">
                    <span>
                      Livraison à {o.customer.city}{o.carrier ? ` par ${o.carrier.name}` : ''} · {paymentName(o).toLowerCase()}
                    </span>
                    <span>{o.shipping ? formatPrice(o.shipping) : 'Livraison offerte'}</span>
                  </div>
                  {o.status !== 'cancelled' && (
                    <div className="mt-3">
                      <button type="button" className="espace-btn espace-btn-ghost" onClick={() => setInvoice(o)}>
                        <i className="bi bi-file-earmark-pdf" /> Voir la facture
                      </button>
                    </div>
                  )}
                </Accordion.Body>
              </Accordion.Item>
            ))}
          </Accordion>
        )}
      </div>
      <InvoicePreview order={invoice} onHide={() => setInvoice(null)} />
    </EspacePage>
  );
}
