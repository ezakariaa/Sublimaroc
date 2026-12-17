import { Col, Container, Row } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { useMeta } from '../context/MetaContext';
import { useCategories } from '../lib/hooks';

export default function Footer() {
  const meta = useMeta();
  const categories = useCategories();
  return (
    <footer className="footer pt-5 pb-4 mt-5">
      <Container>
        <Row className="g-4">
          <Col lg={4}>
            <div className="fs-4 fw-bold text-white mb-2">
              Subli<span style={{ color: 'var(--sm-magenta)' }}>Maroc</span>
            </div>
            <p className="small">
              Votre atelier d’impression au Maroc : impression 3D, sublimation, textile personnalisé, impression à la demande et
              grand format. Particuliers et professionnels.
            </p>
            <div className="d-flex gap-3 fs-5">
              <a href="https://instagram.com" target="_blank" rel="noreferrer" aria-label="Instagram"><i className="bi bi-instagram" /></a>
              <a href="https://facebook.com" target="_blank" rel="noreferrer" aria-label="Facebook"><i className="bi bi-facebook" /></a>
              <a href="https://tiktok.com" target="_blank" rel="noreferrer" aria-label="TikTok"><i className="bi bi-tiktok" /></a>
              <a href={`https://wa.me/${meta.whatsapp}`} target="_blank" rel="noreferrer" aria-label="WhatsApp"><i className="bi bi-whatsapp" /></a>
            </div>
          </Col>
          <Col sm={6} lg={3}>
            <h6>Boutique</h6>
            <ul className="list-unstyled small d-grid gap-2">
              {categories.map((c) => (
                <li key={c.id}><Link to={`/boutique/${c.slug}`}>{c.name}</Link></li>
              ))}
            </ul>
          </Col>
          <Col sm={6} lg={2}>
            <h6>Services</h6>
            <ul className="list-unstyled small d-grid gap-2">
              <li><Link to="/impression-3d">Devis impression 3D</Link></li>
              <li><Link to="/devis">Devis professionnel</Link></li>
              <li><Link to="/suivi">Suivre ma commande</Link></li>
              <li><Link to="/espace">Mon espace</Link></li>
            </ul>
          </Col>
          <Col lg={3}>
            <h6>Contact</h6>
            <ul className="list-unstyled small d-grid gap-2">
              <li><i className="bi bi-geo-alt me-2" />Casablanca, Maroc</li>
              <li><i className="bi bi-whatsapp me-2" /><a href={`https://wa.me/${meta.whatsapp}`}>+{meta.whatsapp}</a></li>
              <li><i className="bi bi-envelope me-2" /><a href="mailto:contact@sublimaroc.ma">contact@sublimaroc.ma</a></li>
              <li><i className="bi bi-clock me-2" />Lun – Sam : 9h – 19h</li>
            </ul>
          </Col>
        </Row>
        <hr className="border-secondary my-4" />
        <div className="d-flex flex-wrap justify-content-between small gap-2">
          <span>© {new Date().getFullYear()} SubliMaroc. Tous droits réservés.</span>
          <span><i className="bi bi-cash-coin me-1" />Paiement à la livraison · Virement bancaire</span>
        </div>
      </Container>
    </footer>
  );
}
