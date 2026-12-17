import { Alert } from 'react-bootstrap';
import { ORDER_FLOW, ORDER_STATUS } from '../lib/format';
import type { Order } from '../lib/types';

export default function OrderTimeline({ order }: { order: Order }) {
  if (order.status === 'cancelled') {
    return (
      <Alert variant="danger" className="mb-0">
        <i className="bi bi-x-circle me-2" />
        Cette commande a été annulée.
      </Alert>
    );
  }
  const current = ORDER_FLOW.indexOf(order.status);
  return (
    <div className="d-flex">
      {ORDER_FLOW.map((s, i) => (
        <div key={s} className={`timeline-step ${i <= current ? 'done' : ''}`}>
          <span className="dot">
            <i className={`bi bi-${ORDER_STATUS[s].icon}`} />
          </span>
          <div className="small mt-1">{ORDER_STATUS[s].label}</div>
        </div>
      ))}
    </div>
  );
}
