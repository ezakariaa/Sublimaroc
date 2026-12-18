import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Badge, Container, Form, InputGroup, Nav, Navbar, Button } from 'react-bootstrap';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useMeta } from '../context/MetaContext';
import MegaMenu, { MEGA_OPEN_EVENT, SHOP_MENU } from './MegaMenu';
import CategoryBar from './CategoryBar';
import { formatPrice } from '../lib/format';
import { useTheme } from '../lib/theme';
import { useWishlist } from '../context/WishlistContext';
import NotificationBell from './NotificationBell';

export function Brand() {
  return (
    <span className="brand d-inline-flex align-items-center gap-2">
      <span className="brand-dots d-inline-flex">
        <span style={{ background: 'var(--sm-cyan)' }} />
        <span style={{ background: 'var(--sm-magenta)' }} />
        <span style={{ background: 'var(--sm-yellow)' }} />
      </span>
      <span>
        Subli<span className="brand-accent">Maroc</span>
      </span>
    </span>
  );
}

export default function Header() {
  const { count } = useCart();
  const { count: wishCount } = useWishlist();
  const { user, logout } = useAuth();
  const { theme, toggle: toggleTheme } = useTheme();
  const meta = useMeta();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [expanded, setExpanded] = useState(false);

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    setExpanded(false);
    navigate(`/boutique${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`);
  };

  const close = () => setExpanded(false);

  // Barre des catégories de services : toujours visible sur la page Services,
  // sinon affichée par-dessus la page au survol (ou au focus) du lien « Services »
  const { pathname } = useLocation();
  const onServicesPage = pathname.startsWith('/services');
  const [barHover, setBarHover] = useState(false);
  const barTimer = useRef<number | undefined>(undefined);
  const hoverBar = (on: boolean) => {
    window.clearTimeout(barTimer.current);
    barTimer.current = window.setTimeout(() => setBarHover(on), on ? 80 : 250);
  };
  useEffect(() => {
    window.clearTimeout(barTimer.current);
    setBarHover(false);
  }, [pathname]);
  useEffect(() => () => window.clearTimeout(barTimer.current), []);
  // Un seul menu ouvert à la fois : l'ouverture du méga-menu Boutique cache la barre, et inversement
  useEffect(() => {
    const onMega = (e: Event) => (e as CustomEvent<string>).detail !== 'services-bar' && setBarHover(false);
    window.addEventListener(MEGA_OPEN_EVENT, onMega);
    return () => window.removeEventListener(MEGA_OPEN_EVENT, onMega);
  }, []);
  useEffect(() => {
    if (barHover) window.dispatchEvent(new CustomEvent(MEGA_OPEN_EVENT, { detail: 'services-bar' }));
  }, [barHover]);
  const barMode = onServicesPage ? 'pinned' : barHover ? 'floating' : 'hidden';

  return (
    <header className="sticky-top">
      <div className="topbar py-1">
        <Container className="d-flex justify-content-between flex-wrap gap-2">
          <span>
            <i className="bi bi-truck me-1" /> Livraison partout au Maroc · Gratuite dès {formatPrice(meta.freeShippingThreshold)}
          </span>
          <span className="d-none d-md-inline">
            <i className="bi bi-cash-coin me-1" /> Paiement à la livraison
            <span className="mx-2">|</span>
            <a href={`https://wa.me/${meta.whatsapp}`} target="_blank" rel="noreferrer">
              <i className="bi bi-whatsapp me-1" />
              +{meta.whatsapp}
            </a>
          </span>
        </Container>
      </div>
      <Navbar expand="xl" bg="white" className="main-nav py-2" expanded={expanded} onToggle={setExpanded}>
        <Container>
          <Navbar.Brand as={Link} to="/" onClick={close}>
            <Brand />
          </Navbar.Brand>
          <div className="d-flex align-items-center gap-3 order-xl-last ms-auto ms-xl-3">
            <button
              type="button"
              className="theme-toggle"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Passer en thème clair' : 'Passer en thème sombre'}
              aria-label={theme === 'dark' ? 'Passer en thème clair' : 'Passer en thème sombre'}
            >
              <i className="bi bi-moon-stars-fill" aria-hidden />
              <i className="bi bi-sun-fill" aria-hidden />
            </button>
            <Link to="/favoris" className="icon-btn" title="Mes favoris" aria-label="Mes favoris" onClick={close}>
              <i className={`bi ${wishCount ? 'bi-heart-fill text-wish' : 'bi-heart'}`} />
              {wishCount > 0 && <span className="wish-count">{wishCount > 99 ? '99+' : wishCount}</span>}
            </Link>
            <NotificationBell onNavigate={close} />
            {user ? (
              <Link to="/espace" className={`espace-link${user.admin ? ' is-admin' : ''}`} title="Mon espace" onClick={close}>
                <i className="bi bi-person-fill espace-link-icon" />
                <span className="espace-link-text">
                  <strong>{user.admin ? 'Espace Admin' : 'Espace Client'}</strong>
                  <small>Compte et gestion</small>
                </span>
              </Link>
            ) : (
              <Link to="/connexion" className="icon-btn" title="Connexion / Mon espace" onClick={close}>
                <i className="bi bi-person" />
              </Link>
            )}
            <Link to="/panier" className="icon-btn" title="Panier" onClick={close}>
              <i className="bi bi-bag" />
              {count > 0 && (
                <Badge pill bg="primary">
                  {count}
                </Badge>
              )}
            </Link>
            <Navbar.Toggle aria-controls="main-nav" className="border-0" />
          </div>
          <Navbar.Collapse id="main-nav">
            <Nav className="ms-xl-4 me-auto">
              <Nav.Link
                as={NavLink}
                to="/services"
                onClick={close}
                className={`services-link ${barMode === 'floating' ? 'is-bar-open' : ''}`}
                onMouseEnter={() => window.matchMedia('(min-width: 1200px)').matches && hoverBar(true)}
                onMouseLeave={() => hoverBar(false)}
                onFocus={() => window.matchMedia('(min-width: 1200px)').matches && hoverBar(true)}
              >
                Services <i className="bi bi-chevron-down services-chevron" />
              </Nav.Link>
              <MegaMenu config={SHOP_MENU} onNavigate={close} />
              <Nav.Link as={NavLink} to="/devis" onClick={close}>
                Devis pro
              </Nav.Link>
              <Nav.Link as={NavLink} to="/suivi" onClick={close}>
                Suivi
              </Nav.Link>
              <Nav.Link as={NavLink} to="/contact" onClick={close}>
                Contact
              </Nav.Link>
            </Nav>
            <Form onSubmit={onSearch} className="my-2 my-xl-0" style={{ minWidth: 220 }}>
              <InputGroup size="sm">
                <Form.Control placeholder="Rechercher un produit…" value={q} onChange={(e) => setQ(e.target.value)} />
                <Button type="submit" variant="secondary" aria-label="Rechercher">
                  <i className="bi bi-search" />
                </Button>
              </InputGroup>
            </Form>
            {user && (
              <Button variant="link" size="sm" className="text-muted d-xl-none ps-0" onClick={() => logout()}>
                Se déconnecter
              </Button>
            )}
          </Navbar.Collapse>
        </Container>
      </Navbar>
      <CategoryBar mode={barMode} onHover={hoverBar} />
    </header>
  );
}
