import { useEffect, useState } from 'react';
import { Alert, Container, Spinner } from 'react-bootstrap';
import { Outlet } from 'react-router-dom';
import Header from './Header';
import Footer from './Footer';
import { useMeta } from '../context/MetaContext';
import { api } from '../lib/api';

/**
 * L'API hébergée gratuitement s'endort après une période sans visite : le premier appel
 * peut prendre près d'une minute. On prévient le visiteur au lieu de laisser une page vide.
 */
function useServerWaking() {
  const [waking, setWaking] = useState(false);
  useEffect(() => {
    let done = false;
    const timer = window.setTimeout(() => !done && setWaking(true), 3000);
    const finish = () => {
      done = true;
      window.clearTimeout(timer);
      setWaking(false);
    };
    api.get('/health').then(finish, finish);
    return () => window.clearTimeout(timer);
  }, []);
  return waking;
}

export default function Layout() {
  const meta = useMeta();
  const waking = useServerWaking();
  return (
    <div className="d-flex flex-column min-vh-100">
      <Header />
      {meta.demoMode && (
        <Alert variant="warning" className="rounded-0 mb-0 py-1 small text-center border-0">
          <Container>
            <i className="bi bi-cone-striped me-1" />
            Mode démo : données locales, Firebase non configuré. Voir le README pour connecter Firestore.
          </Container>
        </Alert>
      )}
      {waking && (
        <div className="server-waking" role="status">
          <Spinner animation="border" size="sm" />
          <span>
            <strong>Démarrage du serveur…</strong> La première visite peut prendre jusqu’à une minute, merci de
            patienter.
          </span>
        </div>
      )}
      <main className="flex-grow-1">
        <Outlet />
      </main>
      <Footer />
      <a
        className="whatsapp-float"
        href={`https://wa.me/${meta.whatsapp}?text=${encodeURIComponent('Bonjour SubliMaroc, j’ai une question :')}`}
        target="_blank"
        rel="noreferrer"
        aria-label="Nous écrire sur WhatsApp"
      >
        <i className="bi bi-whatsapp" />
      </a>
    </div>
  );
}
