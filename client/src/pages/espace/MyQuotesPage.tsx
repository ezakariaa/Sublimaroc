import { Badge, Table } from 'react-bootstrap';
import { Link, Navigate } from 'react-router-dom';
import Loading from '../../components/Loading';
import { EspacePage } from '../../components/espace/EspaceUI';
import { useAuth } from '../../context/AuthContext';
import { useMeta } from '../../context/MetaContext';
import { useFetch } from '../../lib/hooks';
import { formatDate, formatPrice, QUOTE_STATUS, SERVICE_LABELS, whatsappLink } from '../../lib/format';
import type { Quote } from '../../lib/types';

export default function MyQuotesPage() {
  const { user, loading } = useAuth();
  const meta = useMeta();
  const quotes = useFetch<Quote[]>(user ? '/quotes/mine' : null);

  if (loading) return <Loading />;
  if (!user) return <Navigate to="/connexion" state={{ from: '/espace/devis' }} replace />;

  return (
    <EspacePage
      title="Mes devis"
      subtitle="Vos demandes de devis et les prix proposés par notre équipe."
      backLabel="Espace Client"
      actions={
        <Link to="/devis" className="espace-btn espace-btn-primary">
          <i className="bi bi-plus-lg" /> Nouvelle demande
        </Link>
      }
    >
      <div className="espace-panel">
        {quotes.loading ? (
          <Loading />
        ) : !quotes.data?.length ? (
          <div className="espace-empty">
            <i className="bi bi-file-earmark-text" />
            <p className="mt-2">Aucune demande de devis pour le moment.</p>
            <Link to="/impression-3d" className="espace-btn espace-btn-primary">
              Estimer une impression 3D
            </Link>
          </div>
        ) : (
          <Table responsive className="mb-0 align-middle small">
            <thead>
              <tr className="text-muted text-uppercase" style={{ fontSize: '0.72rem', letterSpacing: '0.06em' }}>
                <th>N°</th>
                <th>Date</th>
                <th>Service</th>
                <th>Qté</th>
                <th>Prix proposé</th>
                <th>Statut</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {quotes.data.map((q) => (
                <tr key={q.id}>
                  <td className="fw-semibold">{q.number}</td>
                  <td>{formatDate(q.createdAt)}</td>
                  <td>
                    {SERVICE_LABELS[q.service]}
                    {q.category && <div className="text-muted small">{q.category}</div>}
                  </td>
                  <td>{q.quantity}</td>
                  <td>
                    {q.quotedPrice != null ? (
                      <strong>{formatPrice(q.quotedPrice)}</strong>
                    ) : q.estimate ? (
                      <span className="text-muted">≈ {formatPrice(q.estimate)} (estimation)</span>
                    ) : (
                      <span className="text-muted">En cours d’étude</span>
                    )}
                  </td>
                  <td>
                    <Badge bg={QUOTE_STATUS[q.status].bg}>{QUOTE_STATUS[q.status].label}</Badge>
                  </td>
                  <td className="text-end">
                    <a
                      href={whatsappLink(meta.whatsapp, `Bonjour, je vous contacte au sujet de mon devis ${q.number}.`)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-success"
                      title="Discuter sur WhatsApp"
                    >
                      <i className="bi bi-whatsapp fs-5" />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </div>
    </EspacePage>
  );
}
