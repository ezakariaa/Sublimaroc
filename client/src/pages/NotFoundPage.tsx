import { Container } from 'react-bootstrap';
import LinkButton from '../components/LinkButton';

export default function NotFoundPage() {
  return (
    <Container className="text-center py-5">
      <div className="display-1 fw-bold text-gradient">404</div>
      <h1 className="h3">Page introuvable</h1>
      <p className="text-muted">La page que vous cherchez n’existe pas ou a été déplacée.</p>
      <LinkButton to="/">
        Retour à l’accueil
      </LinkButton>
    </Container>
  );
}
