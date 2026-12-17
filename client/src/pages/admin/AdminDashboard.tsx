import { Alert, Badge, Card, Col, Row, Table } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import Loading from '../../components/Loading';
import { useFetch } from '../../lib/hooks';
import { formatDate, formatPrice, ORDER_STATUS } from '../../lib/format';
import type { Order } from '../../lib/types';

interface Stats {
  revenueTotal: number;
  revenueMonth: number;
  ordersCount: number;
  pendingOrders: number;
  productsCount: number;
  activeProducts: number;
  newQuotes: number;
  quotesCount: number;
  usersCount: number;
  last30Days: { date: string; total: number; count: number }[];
  recentOrders: Order[];
}

export default function AdminDashboard() {
  const { data, loading, error } = useFetch<Stats>('/admin/stats');
  if (loading) return <Loading />;
  if (error || !data) return <Alert variant="danger">{error}</Alert>;
  const maxDay = Math.max(1, ...data.last30Days.map((d) => d.total));

  const cards = [
    { label: 'CA du mois', value: formatPrice(data.revenueMonth), icon: 'graph-up-arrow', color: '#e5197e' },
    { label: 'Commandes en attente', value: data.pendingOrders, icon: 'hourglass-split', color: '#ffc400', to: '/admin/commandes' },
    { label: 'Nouveaux devis', value: data.newQuotes, icon: 'chat-square-text', color: '#00aeef', to: '/admin/devis' },
    { label: 'Utilisateurs inscrits', value: data.usersCount, icon: 'people', color: '#16a34a', to: '/admin/utilisateurs' },
  ];

  return (
    <>
      <h1 className="h3 fw-bold mb-4">Statistiques des ventes</h1>
      <Row className="g-3 mb-4">
        {cards.map((c) => (
          <Col key={c.label} sm={6} xl={3}>
            <Card className="stat-card h-100" as={c.to ? Link : 'div'} {...(c.to ? { to: c.to } : {})}>
              <Card.Body className="d-flex align-items-center gap-3">
                <span className="stat-icon" style={{ background: `${c.color}22`, color: c.color }}>
                  <i className={`bi bi-${c.icon}`} />
                </span>
                <div>
                  <div className="small text-muted">{c.label}</div>
                  <div className="fs-4 fw-bold text-dark">{c.value}</div>
                </div>
              </Card.Body>
            </Card>
          </Col>
        ))}
      </Row>
      <Row className="g-3">
        <Col xl={7}>
          <Card className="stat-card h-100">
            <Card.Body>
              <div className="d-flex justify-content-between mb-3">
                <h6 className="fw-bold mb-0">Ventes — 30 derniers jours</h6>
                <span className="small text-muted">Total : {formatPrice(data.revenueTotal)}</span>
              </div>
              <div className="mini-chart">
                {data.last30Days.map((d) => (
                  <div
                    key={d.date}
                    className="bar"
                    style={{ height: `${(d.total / maxDay) * 100}%` }}
                    title={`${formatDate(d.date)} : ${formatPrice(d.total)} (${d.count} cmd)`}
                  />
                ))}
              </div>
            </Card.Body>
          </Card>
        </Col>
        <Col xl={5}>
          <Card className="stat-card h-100">
            <Card.Body>
              <div className="d-flex justify-content-between mb-3">
                <h6 className="fw-bold mb-0">Dernières commandes</h6>
                <Link to="/admin/commandes" className="small">
                  Tout voir
                </Link>
              </div>
              <Table size="sm" hover className="small mb-0">
                <tbody>
                  {data.recentOrders.map((o) => (
                    <tr key={o.id}>
                      <td className="fw-semibold">{o.number}</td>
                      <td>{o.customer.name}</td>
                      <td>
                        <Badge bg={ORDER_STATUS[o.status].bg}>{ORDER_STATUS[o.status].label}</Badge>
                      </td>
                      <td className="text-end">{formatPrice(o.total)}</td>
                    </tr>
                  ))}
                  {data.recentOrders.length === 0 && (
                    <tr>
                      <td className="text-muted">Aucune commande pour le moment.</td>
                    </tr>
                  )}
                </tbody>
              </Table>
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </>
  );
}
