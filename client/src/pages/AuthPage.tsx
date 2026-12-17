import { useState, type FormEvent } from 'react';
import { Alert, Button, Card, Container, Form, Spinner, Tab, Tabs } from 'react-bootstrap';
import { Navigate, useLocation } from 'react-router-dom';
import { authErrorMessage, useAuth } from '../context/AuthContext';

export default function AuthPage() {
  const auth = useAuth();
  const from = (useLocation().state as { from?: string } | null)?.from;
  const [tab, setTab] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  if (auth.user) return <Navigate to={from ?? '/espace'} replace />;

  if (!auth.firebaseEnabled) {
    return (
      <Container className="py-5" style={{ maxWidth: 480 }}>
        <Card className="border-0 shadow-sm">
          <Card.Body className="p-4 text-center">
            <i className="bi bi-cone-striped fs-1 text-warning" />
            <h1 className="h4 fw-bold mt-2">Mode démo</h1>
            <p className="text-muted">
              Les comptes clients nécessitent Firebase Authentication (voir README). Vous pouvez tester l’espace
              d’administration en mode démo.
            </p>
            <Button onClick={auth.demoAdminLogin}>
              <i className="bi bi-speedometer2 me-2" />
              Connexion admin démo
            </Button>
          </Card.Body>
        </Card>
      </Container>
    );
  }

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      await fn();
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    run(() => (tab === 'login' ? auth.login(email, password) : auth.register(name, email, password)));
  };

  return (
    <Container className="py-5" style={{ maxWidth: 480 }}>
      <Card className="border-0 shadow-sm">
        <Card.Body className="p-4">
          <h1 className="h4 fw-bold text-center mb-4">Mon compte SubliMaroc</h1>
          <Tabs activeKey={tab} onSelect={(k) => setTab(k ?? 'login')} className="mb-3" fill>
            <Tab eventKey="login" title="Connexion" />
            <Tab eventKey="register" title="Créer un compte" />
          </Tabs>
          <Form onSubmit={onSubmit}>
            {tab === 'register' && (
              <Form.Group className="mb-3">
                <Form.Label>Nom complet</Form.Label>
                <Form.Control required value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
              </Form.Group>
            )}
            <Form.Group className="mb-3">
              <Form.Label>E-mail</Form.Label>
              <Form.Control required type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Mot de passe</Form.Label>
              <Form.Control
                required
                type="password"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
              />
            </Form.Group>
            {error && <Alert variant="danger" className="small">{error}</Alert>}
            {info && <Alert variant="success" className="small">{info}</Alert>}
            <Button type="submit" className="w-100" size="lg" disabled={busy}>
              {busy ? <Spinner size="sm" animation="border" /> : tab === 'login' ? 'Se connecter' : 'Créer mon compte'}
            </Button>
          </Form>
          {tab === 'login' && (
            <Button
              variant="link"
              size="sm"
              className="w-100 mt-2"
              onClick={() => {
                if (!email) return setError('Saisissez votre e-mail pour réinitialiser le mot de passe.');
                run(async () => {
                  await auth.resetPassword(email);
                  setInfo('E-mail de réinitialisation envoyé.');
                });
              }}
            >
              Mot de passe oublié ?
            </Button>
          )}
          <div className="text-center text-muted small my-3">ou</div>
          <Button variant="outline-secondary" className="w-100" onClick={() => run(auth.loginWithGoogle)} disabled={busy}>
            <i className="bi bi-google me-2" />
            Continuer avec Google
          </Button>
        </Card.Body>
      </Card>
    </Container>
  );
}
