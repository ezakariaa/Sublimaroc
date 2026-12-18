import { Link } from 'react-router-dom';

interface Tile {
  icon: string;
  title: string;
  text: string;
  /** Page (`/impression-3d`) ou ancre de la page en cours (`#univers`) */
  to: string;
  tone: 'cyan' | 'magenta' | 'yellow' | 'violet';
}

const TILES: Tile[] = [
  { icon: 'box', title: 'Impression 3D', text: 'Prototypes & pièces', to: '/impression-3d', tone: 'cyan' },
  { icon: 'cup-hot', title: 'Sublimation', text: 'Mugs, coussins, gourdes', to: '#univers', tone: 'magenta' },
  { icon: 'person-bounding-box', title: 'Textile', text: 'T-shirts, hoodies, tote bags', to: '#univers', tone: 'yellow' },
  { icon: 'printer', title: 'Papier & grand format', text: 'Cartes, flyers, roll-up', to: '#univers', tone: 'violet' },
];

/** Panneau « Nos savoir-faire » : 4 services cliquables et deux étiquettes (en-tête de la page Services) */
export default function HeroShowcase() {
  return (
    <div className="hero-showcase">
      <div className="hs-panel">
        <div className="hs-panel-head">
          <span className="hs-dots" aria-hidden>
            <i /> <i /> <i />
          </span>
          Nos savoir-faire
        </div>
        <div className="hs-grid">
          {TILES.map((t, i) => {
            const inner = (
              <>
                <span className="hs-icon">
                  <i className={`bi bi-${t.icon}`} />
                </span>
                <strong>{t.title}</strong>
                <small>{t.text}</small>
                <i className={`bi ${t.to.startsWith('#') ? 'bi-arrow-down-right' : 'bi-arrow-up-right'} hs-go`} />
              </>
            );
            const props = { className: `hs-tile tone-${t.tone}`, style: { animationDelay: `${0.1 + i * 0.08}s` } };
            return t.to.startsWith('#') ? (
              <a key={t.title} href={t.to} {...props}>
                {inner}
              </a>
            ) : (
              <Link key={t.title} to={t.to} {...props}>
                {inner}
              </Link>
            );
          })}
        </div>
      </div>
      <div className="hs-chip hs-chip-top">
        <i className="bi bi-lightning-charge-fill" /> Devis en 24 h
      </div>
      <div className="hs-chip hs-chip-bottom">
        <i className="bi bi-box-seam" /> Dès 1 pièce
      </div>
    </div>
  );
}
