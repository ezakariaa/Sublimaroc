import { usePageMeta } from '../lib/pageMeta';
import { Card, Col, Container, Row } from 'react-bootstrap';
import { useSearchParams } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import QuoteForm from '../components/QuoteForm';
import type { QuoteService } from '../lib/types';
import { SERVICE_LABELS, serviceForCategory } from '../lib/format';
import { useCategories } from '../lib/hooks';

export default function QuotePage() {
  usePageMeta('Demande de devis', 'Demandez un devis gratuit pour vos impressions personnalisées : entreprises, événements, écoles. Réponse sous 24 h.');
  const [params] = useSearchParams();
  const categories = useCategories();
  // ?categorie=carterie : demande venue du bouton devis d'une catégorie du menu Services
  const category = categories.find((c) => c.slug === params.get('categorie'));
  const service = (params.get('service') ?? (category ? serviceForCategory(category) : null)) as QuoteService | null;
  const valid = service && service in SERVICE_LABELS ? service : 'autre';

  return (
    <>
      <PageHeader
        title={category ? `Devis ${category.name}` : 'Demande de devis'}
        subtitle="Grandes quantités, produits sur mesure, goodies d’entreprise : réponse sous 24h."
        crumbs={category ? [{ label: 'Devis', to: '/devis' }, { label: category.name }] : [{ label: 'Devis' }]}
      />
      <Container>
        <Row className="g-4">
          <Col lg={8}>
            <Card className="border-0 shadow-sm">
              <Card.Body className="p-4">
                <QuoteForm key={`${category?.id ?? ''}-${valid}`} service={valid} category={category?.name} />
              </Card.Body>
            </Card>
          </Col>
          <Col lg={4}>
            <div className="bg-soft rounded-4 p-4">
              <h5 className="fw-bold">Pourquoi SubliMaroc ?</h5>
              <ul className="list-unstyled d-grid gap-3 mt-3 mb-0">
                {[
                  ['lightning-charge', 'Réponse sous 24h ouvrables'],
                  ['graph-down-arrow', 'Prix dégressifs dès 10 pièces'],
                  ['palette', 'Conseil et création graphique'],
                  ['building', 'Factures pour entreprises (ICE)'],
                  ['truck', 'Livraison dans tout le Maroc'],
                ].map(([icon, text]) => (
                  <li key={text} className="d-flex gap-2">
                    <i className={`bi bi-${icon} text-primary`} />
                    {text}
                  </li>
                ))}
              </ul>
            </div>
          </Col>
        </Row>
      </Container>
    </>
  );
}
