import { Fragment } from 'react';
import { Col, Container, Row } from 'react-bootstrap';
import LinkButton from '../components/LinkButton';
import { Link } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import ReviewsSection from '../components/ReviewsSection';
import Loading from '../components/Loading';
import { fileUrl } from '../lib/api';
import { useCategories, useFetch } from '../lib/hooks';
import type { Product } from '../lib/types';
import { gradientFor } from '../lib/visuals';
import { useMeta } from '../context/MetaContext';
import { formatPrice } from '../lib/format';

const SERVICES = [
  { icon: 'box', title: 'Impression 3D', text: 'PLA, PETG, ABS, TPU et résine. Prototypes, pièces techniques, figurines et déco.', to: '/impression-3d' },
  { icon: 'cup-hot', title: 'Sublimation', text: 'Mugs, coussins, puzzles, gourdes et plaques photo aux couleurs éclatantes.', to: '/boutique/sublimation' },
  { icon: 'person-bounding-box', title: 'Impression à la demande', text: 'T-shirts, hoodies, tote bags : dès 1 pièce, sans stock, impression DTF durable.', to: '/boutique/impression-demande' },
  { icon: 'printer', title: 'Papier & grand format', text: 'Cartes de visite, flyers, stickers, roll-up et bâches pour votre communication.', to: '/boutique/impression-papier' },
];

const HERO_WORDS = [
  ...'Donnez vie à vos idées avec'.split(' ').map((text) => ({ text, grad: false })),
  { text: 'l’impression', grad: true },
  { text: 'personnalisée', grad: true },
];

const HERO_TILES = [
  { icon: 'box', title: 'Impression 3D', text: 'Prototypes & pièces', to: '/impression-3d', tone: 'cyan' },
  { icon: 'cup-hot', title: 'Sublimation', text: 'Mugs, coussins, gourdes', to: '/services', tone: 'magenta' },
  { icon: 'person-bounding-box', title: 'Textile', text: 'T-shirts, hoodies, tote bags', to: '/services', tone: 'yellow' },
  { icon: 'printer', title: 'Papier & grand format', text: 'Cartes, flyers, roll-up', to: '/services', tone: 'violet' },
];

export default function HomePage() {
  const meta = useMeta();
  const categories = useCategories();
  const featured = useFetch<Product[]>('/products?featured=1&limit=8');

  return (
    <>
      {/* HERO */}
      <section className="hero py-4 py-lg-5">
        <Container className="py-lg-3">
          <Row className="align-items-center g-5">
            <Col lg={6}>
              <span className="badge rounded-pill text-bg-light mb-3 px-3 py-2 hero-in" style={{ animationDelay: '0s' }}>
                <i className="bi bi-geo-alt-fill text-primary me-1" /> Atelier d’impression au Maroc
              </span>
              <h1 className="mb-3 hero-title" aria-label="Donnez vie à vos idées avec l’impression personnalisée">
                {HERO_WORDS.map((w, i) => (
                  <Fragment key={i}>
                    <span className="hw" aria-hidden>
                      <span className={`hw-in${w.grad ? ' is-grad' : ''}`} style={{ animationDelay: `${0.15 + i * 0.09}s` }}>
                        {w.text}
                      </span>
                    </span>{' '}
                  </Fragment>
                ))}
              </h1>
              <p className="lead text-white-50 mb-0 hero-in" style={{ animationDelay: '0.85s' }}>
                Impression 3D, sublimation, textile à la demande et produits personnalisés. À l’unité ou en série, livrés
                partout au Maroc avec paiement à la livraison.
              </p>
            </Col>
            <Col lg={6} className="d-none d-md-block">
              <div className="hero-showcase">
                <div className="hs-panel">
                  <div className="hs-panel-head">
                    <span className="hs-dots" aria-hidden>
                      <i /> <i /> <i />
                    </span>
                    Nos savoir-faire
                  </div>
                  <div className="hs-grid">
                    {HERO_TILES.map((t, i) => (
                      <Link key={t.title} to={t.to} className={`hs-tile tone-${t.tone}`} style={{ animationDelay: `${0.1 + i * 0.08}s` }}>
                        <span className="hs-icon">
                          <i className={`bi bi-${t.icon}`} />
                        </span>
                        <strong>{t.title}</strong>
                        <small>{t.text}</small>
                        <i className="bi bi-arrow-up-right hs-go" />
                      </Link>
                    ))}
                  </div>
                </div>
                <div className="hs-chip hs-chip-top">
                  <i className="bi bi-lightning-charge-fill" /> Devis en 24 h
                </div>
                <div className="hs-chip hs-chip-bottom">
                  <i className="bi bi-box-seam" /> Dès 1 pièce
                </div>
              </div>
            </Col>
          </Row>
        </Container>
      </section>

      {/* RÉASSURANCE */}
      <section className="py-4 border-bottom">
        <Container>
          <Row className="g-3 text-center text-md-start">
            {[
              ['truck', 'Livraison 24–72h', `Gratuite dès ${formatPrice(meta.freeShippingThreshold)}`],
              ['cash-coin', 'Paiement à la livraison', 'Payez à la réception'],
              ['brush', '100% personnalisable', 'Vos photos, textes et logos'],
              ['award', 'Qualité professionnelle', 'Matériel et encres premium'],
            ].map(([icon, title, text]) => (
              <Col key={title} xs={6} md={3} className="trust-item d-md-flex align-items-center gap-3">
                <i className={`bi bi-${icon}`} />
                <div>
                  <div className="fw-semibold small">{title}</div>
                  <div className="text-muted small">{text}</div>
                </div>
              </Col>
            ))}
          </Row>
        </Container>
      </section>

      {/* COMMENT ÇA MARCHE */}
      <section className="py-5">
        <Container>
          <div className="text-center mb-5">
            <h2 className="section-title">
              <span className="eyebrow">Simple & rapide</span>
              Comment ça marche ?
            </h2>
          </div>
          <Row className="g-4 text-center">
            {[
              ['Choisissez', 'Sélectionnez un produit ou envoyez votre fichier 3D / maquette.'],
              ['Personnalisez', 'Ajoutez votre photo, texte ou logo et choisissez vos options.'],
              ['Validez', 'Commandez en 1 minute, sans compte. Nous confirmons par téléphone.'],
              ['Recevez', 'Production en atelier puis livraison chez vous, paiement à la réception.'],
            ].map(([title, text], i) => (
              <Col key={title} md={3}>
                <div className="step-num mb-3">{i + 1}</div>
                <h5 className="fw-bold">{title}</h5>
                <p className="text-muted small">{text}</p>
              </Col>
            ))}
          </Row>
        </Container>
      </section>

      {/* SERVICES */}
      <section className="py-5 bg-soft">
        <Container>
          <div className="text-center mb-4">
            <h2 className="section-title">
              <span className="eyebrow">Nos services</span>
              Un atelier complet, du prototype à la série
            </h2>
          </div>
          <Row className="g-4">
            {SERVICES.map((s) => (
              <Col key={s.title} md={6} lg={3}>
                <Link to={s.to} className="category-tile">
                  <span className="tile-icon" style={{ background: gradientFor(s.title) }}>
                    <i className={`bi bi-${s.icon}`} />
                  </span>
                  <h5 className="fw-bold">{s.title}</h5>
                  <p className="small text-muted mb-0">{s.text}</p>
                </Link>
              </Col>
            ))}
          </Row>
        </Container>
      </section>

      {/* CATÉGORIES */}
      <section className="py-5">
        <Container>
          <div className="text-center mb-4">
            <h2 className="section-title">
              <span className="eyebrow">Nos univers</span>
              Que souhaitez-vous imprimer ?
            </h2>
          </div>
          <Row className="g-3 row-cols-2 row-cols-md-3 row-cols-lg-5">
            {categories.map((c) => (
              <Col key={c.id}>
                <Link to={`/boutique/${c.slug}`} className={`category-tile text-center ${c.image ? 'has-photo' : ''}`}>
                  {c.image ? (
                    <span className="tile-photo">
                      <img src={fileUrl(c.image)} alt="" loading="lazy" />
                    </span>
                  ) : (
                    <span className="tile-icon" style={{ background: gradientFor(c.slug) }}>
                      <i className={`bi bi-${c.icon ?? 'tag'}`} />
                    </span>
                  )}
                  <div className="fw-semibold">{c.name}</div>
                  <div className="small text-muted d-none d-md-block mt-1">{c.description}</div>
                </Link>
              </Col>
            ))}
          </Row>
        </Container>
      </section>

      {/* PRODUITS VEDETTES */}
      <section className="py-5 bg-soft">
        <Container>
          <div className="d-flex justify-content-between align-items-end mb-4 flex-wrap gap-2">
            <h2 className="section-title mb-0">
              <span className="eyebrow">Best-sellers</span>
              Produits populaires
            </h2>
            <Link to="/boutique" className="fw-semibold">
              Voir tout <i className="bi bi-arrow-right" />
            </Link>
          </div>
          {featured.loading ? (
            <Loading />
          ) : (
            <Row className="g-3 g-md-4 row-cols-2 row-cols-md-3 row-cols-lg-4">
              {featured.data?.map((p) => (
                <Col key={p.id}>
                  <ProductCard product={p} />
                </Col>
              ))}
            </Row>
          )}
        </Container>
      </section>

      {/* CTA 3D */}
      <section className="py-5">
        <Container>
          <div className="cta-band p-4 p-lg-5">
            <Row className="align-items-center g-4">
              <Col lg={8}>
                <h2 className="fw-bold">Vous avez un fichier STL ?</h2>
                <p className="mb-0 opacity-75">
                  Déposez-le et obtenez une estimation de prix immédiate selon la matière, le remplissage et la qualité.
                </p>
              </Col>
              <Col lg={4} className="text-lg-end">
                <LinkButton to="/impression-3d" variant="light" size="lg">
                  <i className="bi bi-upload me-2" />
                  Estimer mon impression
                </LinkButton>
              </Col>
            </Row>
          </div>
        </Container>
      </section>

      {/* AVIS CLIENTS */}
      <ReviewsSection />

      {/* B2B */}
      <section className="py-5 bg-soft">
        <Container>
          <div className="text-center">
            <h3 className="fw-bold">Entreprises, écoles, événements</h3>
            <p className="text-muted">Tarifs dégressifs dès 10 pièces, goodies, merchandising et signalétique.</p>
            <LinkButton to="/devis" variant="secondary" size="lg">
              Demander un devis professionnel
            </LinkButton>
          </div>
        </Container>
      </section>
    </>
  );
}
