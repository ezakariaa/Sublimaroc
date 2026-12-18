import { Fragment, useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Col, Container, Row } from 'react-bootstrap';
import { fileUrl } from '../lib/api';
import { useFetch } from '../lib/hooks';
import type { BannerPriceMode, HeroBanner } from '../lib/types';

export type BannerContent = Pick<HeroBanner, 'tag' | 'title' | 'highlight' | 'description' | 'image' | 'overlay'> &
  Partial<Pick<HeroBanner, 'price' | 'priceMode' | 'priceUnit' | 'priceNote' | 'priceStyle'>>;

/** Façons d'afficher le prix : libellé (admin), texte avant et après le montant, précision par défaut */
export const PRICE_MODES: { key: BannerPriceMode; label: string; icon: string; prefix: string; suffix: string; note?: string; ring: string }[] = [
  { key: 'from', label: 'À partir de', icon: 'bi-arrow-up-right', prefix: 'À partir de', suffix: '', ring: 'Offre spéciale' },
  { key: 'quantity', label: 'Selon la quantité', icon: 'bi-bar-chart-steps', prefix: 'Dès', suffix: '/ pièce', note: 'Prix dégressif selon la quantité', ring: 'Prix dégressif selon la quantité' },
  { key: 'unit', label: 'Par pièce', icon: 'bi-box', prefix: '', suffix: '/ pièce', ring: 'Prix à la pièce' },
  { key: 'm2', label: 'Par m²', icon: 'bi-aspect-ratio', prefix: '', suffix: '/ m²', ring: 'Prix au mètre carré' },
  { key: 'fixed', label: 'Prix fixe', icon: 'bi-tag', prefix: 'Prix', suffix: '', ring: 'Prix unique' },
  { key: 'custom', label: 'Autre unité', icon: 'bi-pencil', prefix: '', suffix: '', ring: 'Prix' },
];

const amountFormat = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

/** Texte du prix sur une ligne (liste admin) ; null s'il n'y a pas de prix */
export function priceSummary(b: BannerContent): string | null {
  if (b.price === null || b.price === undefined) return null;
  const mode = PRICE_MODES.find((m) => m.key === b.priceMode) ?? PRICE_MODES[0];
  const suffix = mode.key === 'custom' ? (b.priceUnit?.trim() ? `/ ${b.priceUnit.trim()}` : '') : mode.suffix;
  return [mode.prefix, `${amountFormat.format(b.price)} DH`, suffix].filter(Boolean).join(' ');
}

/** Pastille prix (tampon rond) : affichée seulement si un montant est saisi */
export function PriceStamp({ banner, animate = true, delay = 0.9 }: { banner: BannerContent; animate?: boolean; delay?: number }) {
  if (banner.price === null || banner.price === undefined) return null;
  const mode = PRICE_MODES.find((m) => m.key === banner.priceMode) ?? PRICE_MODES[0];
  const unit = mode.key === 'custom' ? banner.priceUnit?.trim() ?? '' : mode.suffix.replace(/^\/\s*/, '');
  const base = mode.key === 'custom' && unit ? `Prix par ${unit}` : mode.ring;
  const ring = (banner.priceNote?.trim() || base).toUpperCase();
  // Texte répété jusqu'à faire le tour complet de l'anneau (environ 44 caractères)
  const times = Math.max(1, Math.round(44 / (ring.length + 3)));
  const ringText = Array.from({ length: times }, () => `${ring}  •  `).join('');
  const id = `ring-${Math.round(banner.price * 100)}-${mode.key}`;
  return (
    <div
      className={`price-stamp${animate ? '' : ' is-static'}`}
      style={{ animationDelay: `${delay}s, ${delay + 0.9}s` }}
      aria-label={[mode.prefix, `${amountFormat.format(banner.price)} DH`, unit && `par ${unit}`, ring].filter(Boolean).join(' ')}
    >
      <svg className="ps-ring" viewBox="0 0 200 200" aria-hidden>
        <defs>
          <path id={id} d="M 100,100 m -82,0 a 82,82 0 1,1 164,0 a 82,82 0 1,1 -164,0" />
        </defs>
        <text>
          <textPath href={`#${id}`} textLength={515} lengthAdjust="spacing">
            {ringText}
          </textPath>
        </text>
      </svg>
      <div className="ps-core" aria-hidden>
        {mode.prefix && <span className="ps-prefix">{mode.prefix}</span>}
        <strong className="ps-amount">{amountFormat.format(banner.price)}</strong>
        <span className="ps-cur">
          DH{unit && <em> / {unit}</em>}
        </span>
      </div>
    </div>
  );
}

/** Étiquette de prix suspendue (style par défaut) */
export function PriceTag({ banner, animate = true, delay = 0.9 }: { banner: BannerContent; animate?: boolean; delay?: number }) {
  if (banner.price === null || banner.price === undefined) return null;
  const mode = PRICE_MODES.find((m) => m.key === banner.priceMode) ?? PRICE_MODES[0];
  const unit = mode.key === 'custom' ? banner.priceUnit?.trim() ?? '' : mode.suffix.replace(/^\/\s*/, '');
  const note = banner.priceNote?.trim() || mode.note;
  return (
    <div
      className={`price-tag${animate ? '' : ' is-static'}`}
      style={{ animationDelay: `${delay}s, ${delay + 0.9}s` }}
      aria-label={[mode.prefix, `${amountFormat.format(banner.price)} DH`, unit && `par ${unit}`, note].filter(Boolean).join(' ')}
    >
      <span className="pt-string" aria-hidden />
      <div className="pt-body" aria-hidden>
        <span className="pt-hole" />
        {mode.prefix && <span className="pt-prefix">{mode.prefix}</span>}
        <div className="pt-amount">
          <strong>{amountFormat.format(banner.price)}</strong>
          <span>DH</span>
        </div>
        {unit && <span className="pt-unit">par {unit}</span>}
        {note && <span className="pt-note">{note}</span>}
      </div>
    </div>
  );
}

/** Encart prix sous le texte */
function PriceCard({ banner, delay }: { banner: BannerContent; delay: number }) {
  if (banner.price === null || banner.price === undefined) return null;
  const mode = PRICE_MODES.find((m) => m.key === banner.priceMode) ?? PRICE_MODES[0];
  const suffix = mode.key === 'custom' ? (banner.priceUnit?.trim() ? `/ ${banner.priceUnit.trim()}` : '') : mode.suffix;
  const note = banner.priceNote?.trim() || mode.note;
  return (
    <div className="hero-price hero-in" style={{ animationDelay: `${delay}s` }}>
      <span className="hp-icon" aria-hidden>
        <i className={`bi ${mode.key === 'quantity' ? 'bi-graph-down-arrow' : 'bi-tag-fill'}`} />
      </span>
      <div className="hp-body">
        {mode.prefix && <span className="hp-prefix">{mode.prefix}</span>}
        <div className="hp-amount">
          <strong>{amountFormat.format(banner.price)}</strong>
          <span className="hp-cur">DH</span>
          {suffix && <span className="hp-unit">{suffix}</span>}
        </div>
        {note && <small className="hp-note">{note}</small>}
      </div>
    </div>
  );
}

/** Ruban en diagonale dans le coin du hero */
export function PriceRibbon({ banner, animate = true }: { banner: BannerContent; animate?: boolean }) {
  if (banner.price === null || banner.price === undefined || banner.priceStyle !== 'ribbon') return null;
  const text = priceSummary(banner);
  const note = banner.priceNote?.trim() || (PRICE_MODES.find((m) => m.key === banner.priceMode) ?? PRICE_MODES[0]).note;
  return (
    <div className={`price-ribbon${animate ? '' : ' is-static'}`} aria-label={[text, note].filter(Boolean).join(' · ')}>
      <span aria-hidden>
        <strong>{text}</strong>
        {note && <small>{note}</small>}
      </span>
    </div>
  );
}

/** Prix de la bannière dans le style choisi (pastille ou étiquette, colonne de droite) */
export function BannerPriceBadge(props: { banner: BannerContent; animate?: boolean; delay?: number }) {
  const style = props.banner.priceStyle ?? 'tag';
  if (style === 'stamp') return <PriceStamp {...props} />;
  if (style === 'tag') return <PriceTag {...props} />;
  return null;
}

/** Texte affiché tant qu'aucune bannière n'est enregistrée */
export const DEFAULT_BANNER: BannerContent = {
  tag: 'Atelier d’impression au Maroc',
  title: 'Donnez vie à vos idées avec',
  highlight: 'l’impression personnalisée',
  description:
    'Impression 3D, sublimation, textile à la demande et produits personnalisés. À l’unité ou en série, livrés partout au Maroc avec paiement à la livraison.',
  image: '',
  overlay: 55,
};

/** Durée d'affichage de chaque bannière quand plusieurs sont actives */
const ROTATE_MS = 5000;

const words = (text: string) => text.split(/\s+/).filter(Boolean);

/** Fond de la section : image assombrie (plus fort à gauche, côté texte) ou fond par défaut */
export function bannerBackground(b: Pick<BannerContent, 'image' | 'overlay'>): CSSProperties | undefined {
  if (!b.image) return undefined;
  const o = Math.min(90, Math.max(0, b.overlay)) / 100;
  const left = Math.min(0.95, o + 0.2);
  return {
    backgroundImage: `linear-gradient(90deg, rgba(27, 31, 59, ${left}) 0%, rgba(27, 31, 59, ${o}) 55%, rgba(27, 31, 59, ${Math.max(0, o - 0.15)}) 100%), url("${fileUrl(b.image)}")`,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
  };
}

/** Texte de la bannière avec ses animations (badge, titre mot par mot, dégradé animé, description) */
export function BannerText({ banner, animate = true }: { banner: BannerContent; animate?: boolean }) {
  const all = [...words(banner.title).map((text) => ({ text, grad: false })), ...words(banner.highlight).map((text) => ({ text, grad: true }))];
  const label = [banner.title, banner.highlight].filter(Boolean).join(' ');
  return (
    <div className={animate ? '' : 'hero-static'}>
      {banner.tag && (
        <span className="badge rounded-pill text-bg-light mb-3 px-3 py-2 hero-in" style={{ animationDelay: '0s' }}>
          <i className="bi bi-geo-alt-fill text-primary me-1" /> {banner.tag}
        </span>
      )}
      <h1 className="mb-3 hero-title" aria-label={label}>
        {all.map((w, i) => (
          <Fragment key={i}>
            <span className="hw" aria-hidden>
              <span className={`hw-in${w.grad ? ' is-grad' : ''}`} style={{ animationDelay: `${0.15 + i * 0.09}s` }}>
                {w.text}
              </span>
            </span>{' '}
          </Fragment>
        ))}
      </h1>
      {banner.description && (
        <p className="lead text-white-50 mb-0 hero-in" style={{ animationDelay: `${0.35 + all.length * 0.09}s` }}>
          {banner.description}
        </p>
      )}
      {banner.priceStyle === 'card' && <PriceCard banner={banner} delay={0.55 + all.length * 0.09} />}
    </div>
  );
}

/** Hero de l'accueil : bannières de la collection `banners`, en rotation s'il y en a plusieurs */
export default function HeroSection({ aside }: { aside?: ReactNode }) {
  const { data, loading, error } = useFetch<HeroBanner[]>('/banners');
  const banners: BannerContent[] = data?.length ? data : [DEFAULT_BANNER];
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = banners.length;
  const current = banners[index % Math.max(1, count)];

  useEffect(() => {
    if (count < 2 || paused) return;
    const t = window.setInterval(() => setIndex((i) => (i + 1) % count), ROTATE_MS);
    return () => window.clearInterval(t);
  }, [count, paused]);

  // Pas de texte par défaut pendant le chargement : il serait aussitôt remplacé
  const ready = !loading || Boolean(error);
  const sidePrice = current?.price != null && (current.priceStyle ?? 'tag') !== 'card' && current.priceStyle !== 'ribbon';

  return (
    <section
      className={`hero hero-home py-4 py-lg-5${current?.image && ready ? ' has-image' : ''}`}
      style={ready && current ? bannerBackground(current) : undefined}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {ready && current && <PriceRibbon key={`r${index}`} banner={current} />}
      <Container className="py-lg-3">
        <Row className="align-items-center g-5">
          <Col lg={aside ? 6 : sidePrice ? 7 : 8} className={`hero-copy${ready ? '' : ' is-loading'}`}>
            {ready && current && <BannerText key={index} banner={current} />}
            {ready && count > 1 && (
              <div className="hero-dots" role="tablist" aria-label="Bannières">
                {banners.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    role="tab"
                    aria-selected={i === index % count}
                    aria-label={`Bannière ${i + 1}`}
                    className={i === index % count ? 'is-active' : ''}
                    onClick={() => setIndex(i)}
                  >
                    {i === index % count && !paused && <span style={{ animationDuration: `${ROTATE_MS}ms` }} />}
                  </button>
                ))}
              </div>
            )}
          </Col>
          {!aside && ready && sidePrice && (
            <Col lg={5} className="hero-stamp-col">
              <BannerPriceBadge key={index} banner={current} />
            </Col>
          )}
          {aside && (
            <Col lg={6} className="d-none d-md-block">
              {aside}
            </Col>
          )}
        </Row>
      </Container>
    </section>
  );
}
