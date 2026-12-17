import { useEffect, useMemo, useState } from 'react';
import { Accordion, Container } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { loadProducts } from '../components/MegaMenu';
import { useMeta } from '../context/MetaContext';
import { fileUrl } from '../lib/api';
import { whatsappLink } from '../lib/format';
import { useCategories, useSubcategories } from '../lib/hooks';
import { productKind, type Category, type Product } from '../lib/types';
import { gradientFor } from '../lib/visuals';

const EXPERTISES = [
  {
    key: 'impression-3d',
    icon: 'box',
    tone: 'cyan',
    title: 'Impression 3D',
    text: 'FDM (PLA, PETG, ABS, TPU) et résine haute définition : prototypes, pièces techniques, maquettes, figurines et déco.',
    points: ['Volume jusqu’à 30×30×30 cm', 'Prix immédiat depuis votre fichier STL', 'Post-traitement et peinture'],
    to: '/impression-3d',
    cta: 'Estimer mon impression',
  },
  {
    key: 'sublimation',
    icon: 'cup-hot',
    tone: 'magenta',
    title: 'Sublimation',
    text: 'Encre haute définition sur mugs, coussins, puzzles, gourdes, plaques aluminium et textiles polyester.',
    points: ['Couleurs éclatantes et durables', 'Résiste au lave-vaisselle', 'Dès 1 pièce'],
    to: '/devis?service=sublimation',
    cta: 'Demander un devis',
  },
  {
    key: 'impression-demande',
    icon: 'person-bounding-box',
    tone: 'yellow',
    title: 'Textile à la demande',
    text: 'T-shirts, hoodies, tote bags et casquettes imprimés à la commande, sans stock : créateurs, marques, associations.',
    points: ['Impression DTF résistante', 'Sans minimum de commande', 'Broderie sur demande'],
    to: '/devis?service=impression-demande',
    cta: 'Demander un devis',
  },
  {
    key: 'grand-format',
    icon: 'printer',
    tone: 'violet',
    title: 'Papier & grand format',
    text: 'Cartes de visite, flyers, brochures, stickers, étiquettes, roll-up, bâches et kakémonos pour votre communication.',
    points: ['Papiers premium', 'Découpe à la forme', 'Livraison express 48 h'],
    to: '/devis?service=grand-format',
    cta: 'Demander un devis',
  },
];

const STEPS = [
  { icon: 'chat-dots', title: 'Votre demande', text: 'Choisissez un produit ou décrivez votre projet, avec votre fichier ou votre logo.' },
  { icon: 'file-earmark-check', title: 'Devis & maquette', text: 'Devis sous 24 h et bon à tirer à valider avant toute impression.' },
  { icon: 'gear-wide-connected', title: 'Production', text: 'Fabrication dans notre atelier, contrôle qualité pièce par pièce.' },
  { icon: 'truck', title: 'Livraison', text: 'Partout au Maroc en 24 à 72 h, paiement à la réception.' },
];

const FAQ = [
  { q: 'Y a-t-il une quantité minimale ?', a: 'Non pour la plupart des produits : vous pouvez commander dès 1 pièce. Les prix baissent automatiquement avec la quantité.' },
  { q: 'Quel fichier dois-je envoyer ?', a: 'PDF, PNG ou JPG en bonne résolution pour l’impression ; STL, OBJ ou 3MF pour l’impression 3D. Pas de fichier ? Notre équipe peut créer la maquette pour vous.' },
  { q: 'Puis-je voir le résultat avant impression ?', a: 'Oui. Pour les commandes personnalisées, nous vous envoyons un bon à tirer (BAT) à valider avant de lancer la production.' },
  { q: 'Quels sont les délais ?', a: 'En général 2 à 5 jours ouvrés de production selon le produit et la quantité, puis 24 à 72 h de livraison.' },
  { q: 'Comment payer ?', a: 'À la livraison, en espèces, ou par virement bancaire pour les entreprises.' },
];

function quoteLink(c: Category) {
  return c.slug === 'impression-3d' || /impression\s*3d/i.test(c.name) ? '/impression-3d' : `/devis?categorie=${c.slug}`;
}

export default function ServicesPage() {
  const meta = useMeta();
  const allCategories = useCategories();
  const subcategories = useSubcategories();
  const [products, setProducts] = useState<Product[] | null>(null);

  useEffect(() => {
    loadProducts()
      .then(setProducts)
      .catch(() => setProducts([]));
  }, []);

  /** Même règle que la barre des services : catégories avec produits à imprimer, ou encore vides */
  const universes = useMemo(() => {
    if (!products) return [];
    const used = new Set(products.map((p) => p.categoryId));
    const print = products.filter((p) => productKind(p) === 'print');
    const printCats = new Set(print.map((p) => p.categoryId));
    return allCategories
      .filter((c) => printCats.has(c.id) || !used.has(c.id))
      .sort((a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }))
      .map((c) => ({
        category: c,
        count: print.filter((p) => p.categoryId === c.id).length,
        subs: subcategories.filter((s) => s.categoryId === c.id),
      }));
  }, [allCategories, subcategories, products]);

  const productCount = universes.reduce((n, u) => n + u.count, 0);

  return (
    <div className="sv">
      {/* EN-TÊTE */}
      <section className="sv-hero">
        <Container>
          <nav className="sv-crumbs" aria-label="Fil d’Ariane">
            <Link to="/">Accueil</Link>
            <i className="bi bi-chevron-right" />
            <span>Services</span>
          </nav>
          <div className="sv-hero-grid">
            <div>
              <span className="sv-eyebrow">
                <i className="bi bi-stars" /> Atelier d’impression au Maroc
              </span>
              <h1>
                Tous vos projets d’impression, <span className="text-gradient">de 1 à 10 000 pièces</span>
              </h1>
              <p className="sv-lead">
                Impression 3D, sublimation, textile, papeterie et grand format : un seul atelier pour vos cadeaux, votre communication et vos
                prototypes.
              </p>
              <div className="sv-hero-actions">
                <Link to="/devis" className="sv-btn sv-btn-primary">
                  <i className="bi bi-send" /> Demander un devis
                </Link>
                <Link to="/impression-3d" className="sv-btn sv-btn-ghost">
                  <i className="bi bi-box" /> Estimer une impression 3D
                </Link>
              </div>
            </div>
            <div className="sv-stats">
              <div className="sv-stat">
                <strong>{universes.length || '—'}</strong>
                <span>univers d’impression</span>
              </div>
              {productCount > 0 ? (
                <div className="sv-stat">
                  <strong>{productCount}</strong>
                  <span>produits personnalisables</span>
                </div>
              ) : (
                <div className="sv-stat">
                  <strong>24–72 h</strong>
                  <span>livraison partout au Maroc</span>
                </div>
              )}
              <div className="sv-stat">
                <strong>24 h</strong>
                <span>pour recevoir votre devis</span>
              </div>
              <div className="sv-stat">
                <strong>1 pièce</strong>
                <span>minimum sur la plupart des produits</span>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* UNIVERS */}
      <section className="sv-section">
        <Container>
          <div className="sv-head">
            <div>
              <span className="sv-kicker">Nos univers</span>
              <h2>Que souhaitez-vous imprimer ?</h2>
            </div>
            <p>Choisissez un univers pour voir ses produits, ou demandez directement un devis adapté.</p>
          </div>

          {!products ? (
            <div className="sv-grid">
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="sv-card is-loading" />
              ))}
            </div>
          ) : universes.length === 0 ? (
            <p className="text-muted">Les univers d’impression seront bientôt en ligne.</p>
          ) : (
            <div className="sv-grid">
              {universes.map(({ category: c, count, subs }) => (
                <article key={c.id} className="sv-card">
                  <Link to={`/boutique/${c.slug}`} className="sv-card-media" style={c.image ? undefined : { background: gradientFor(c.name) }}>
                    {c.image ? <img src={fileUrl(c.image)} alt="" loading="lazy" /> : <i className={`bi bi-${c.icon ?? 'printer'}`} />}
                    <span className={`sv-count ${count ? '' : 'is-soon'}`}>{count ? `${count} produit${count > 1 ? 's' : ''}` : 'Bientôt'}</span>
                  </Link>
                  <div className="sv-card-body">
                    <h3>
                      <Link to={`/boutique/${c.slug}`}>{c.name}</Link>
                    </h3>
                    {c.description && <p>{c.description}</p>}
                    {subs.length > 0 && (
                      <ul className="sv-subs">
                        {subs.slice(0, 4).map((s) => (
                          <li key={s.id}>
                            <Link to={`/boutique/${c.slug}?sous=${s.slug}`}>{s.name}</Link>
                          </li>
                        ))}
                        {subs.length > 4 && <li className="is-more">+{subs.length - 4}</li>}
                      </ul>
                    )}
                  </div>
                  <div className="sv-card-foot">
                    <Link to={`/boutique/${c.slug}`} className="sv-link">
                      Découvrir <i className="bi bi-arrow-right" />
                    </Link>
                    <Link to={quoteLink(c)} className="sv-quote">
                      <i className="bi bi-chat-square-text" /> Devis
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </Container>
      </section>

      {/* SAVOIR-FAIRE */}
      <section className="sv-section sv-soft">
        <Container>
          <div className="sv-head">
            <div>
              <span className="sv-kicker">Savoir-faire</span>
              <h2>Quatre techniques, un seul atelier</h2>
            </div>
            <p>Nous choisissons la technique la mieux adaptée à votre support, à votre quantité et à votre budget.</p>
          </div>
          <div className="sv-expertises">
            {EXPERTISES.map((e) => (
              <article key={e.key} className={`sv-exp tone-${e.tone}`}>
                <div className="sv-exp-icon">
                  <i className={`bi bi-${e.icon}`} />
                </div>
                <div className="sv-exp-body">
                  <h3>{e.title}</h3>
                  <p>{e.text}</p>
                  <ul>
                    {e.points.map((p) => (
                      <li key={p}>
                        <i className="bi bi-check-circle-fill" /> {p}
                      </li>
                    ))}
                  </ul>
                  <Link to={e.to} className="sv-link">
                    {e.cta} <i className="bi bi-arrow-right" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </Container>
      </section>

      {/* ÉTAPES */}
      <section className="sv-section">
        <Container>
          <div className="sv-head is-center">
            <div>
              <span className="sv-kicker">Simple & rapide</span>
              <h2>Votre projet en 4 étapes</h2>
            </div>
          </div>
          <ol className="sv-steps">
            {STEPS.map((s, i) => (
              <li key={s.title}>
                <div className="sv-step-icon">
                  <i className={`bi bi-${s.icon}`} />
                  <span>{i + 1}</span>
                </div>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {/* FAQ */}
      <section className="sv-section sv-soft">
        <Container>
          <div className="sv-faq">
            <div>
              <span className="sv-kicker">Questions fréquentes</span>
              <h2>Bon à savoir avant de commander</h2>
              <p className="text-muted">Une autre question ? Écrivez-nous sur WhatsApp, nous répondons rapidement.</p>
              <a className="sv-btn sv-btn-whatsapp" href={whatsappLink(meta.whatsapp, 'Bonjour SubliMaroc, j’ai une question sur vos services.')} target="_blank" rel="noreferrer">
                <i className="bi bi-whatsapp" /> Nous écrire
              </a>
            </div>
            <Accordion className="sv-accordion" defaultActiveKey="0">
              {FAQ.map((f, i) => (
                <Accordion.Item key={f.q} eventKey={String(i)}>
                  <Accordion.Header>{f.q}</Accordion.Header>
                  <Accordion.Body>{f.a}</Accordion.Body>
                </Accordion.Item>
              ))}
            </Accordion>
          </div>
        </Container>
      </section>

      {/* APPEL À L’ACTION */}
      <section className="sv-section">
        <Container>
          <div className="sv-cta">
            <div>
              <h2>Un projet pour votre entreprise ou votre événement ?</h2>
              <p>Tarifs dégressifs dès 10 pièces, maquette offerte et un interlocuteur dédié.</p>
            </div>
            <div className="sv-cta-actions">
              <Link to="/devis" className="sv-btn sv-btn-light">
                <i className="bi bi-send" /> Demander un devis
              </Link>
              <a className="sv-btn sv-btn-outline-light" href={whatsappLink(meta.whatsapp, 'Bonjour SubliMaroc, je souhaite un devis.')} target="_blank" rel="noreferrer">
                <i className="bi bi-whatsapp" /> WhatsApp
              </a>
            </div>
          </div>
        </Container>
      </section>
    </div>
  );
}
