import { usePageMeta } from '../lib/pageMeta';
import { Card, Col, Container, Row } from 'react-bootstrap';
import PageHeader from '../components/PageHeader';
import QuoteForm from '../components/QuoteForm';
import { useMeta } from '../context/MetaContext';

export default function ContactPage() {
  usePageMeta('Contact', 'Contactez SubliMaroc par WhatsApp, téléphone ou e-mail pour vos projets d’impression personnalisée.');
  const meta = useMeta();
  return (
    <>
      <PageHeader title="Contact" subtitle="Une question, un projet ? Écrivez-nous." crumbs={[{ label: 'Contact' }]} />
      <Container>
        <Row className="g-4">
          <Col lg={4}>
            <div className="d-grid gap-3">
              <a href={`https://wa.me/${meta.whatsapp}`} target="_blank" rel="noreferrer" className="category-tile">
                <i className="bi bi-whatsapp fs-2 text-success" />
                <div className="fw-bold mt-2">WhatsApp</div>
                <div className="text-muted small">+{meta.whatsapp} · réponse rapide</div>
              </a>
              <a href="mailto:contact@sublimaroc.ma" className="category-tile">
                <i className="bi bi-envelope fs-2 text-primary" />
                <div className="fw-bold mt-2">E-mail</div>
                <div className="text-muted small">contact@sublimaroc.ma</div>
              </a>
              <div className="category-tile">
                <i className="bi bi-geo-alt fs-2 text-info" />
                <div className="fw-bold mt-2">Atelier</div>
                <div className="text-muted small">Casablanca, Maroc · Lun–Sam 9h–19h</div>
              </div>
            </div>
          </Col>
          <Col lg={8}>
            <Card className="border-0 shadow-sm">
              <Card.Body className="p-4">
                <h5 className="fw-bold mb-3">Envoyez-nous un message</h5>
                <QuoteForm service="autre" submitLabel="Envoyer le message" />
              </Card.Body>
            </Card>
          </Col>
        </Row>
      </Container>
    </>
  );
}
