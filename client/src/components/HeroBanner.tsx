import { Fragment, useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Col, Container, Row } from 'react-bootstrap';
import { fileUrl } from '../lib/api';
import { useFetch } from '../lib/hooks';
import type { BannerPriceMode, HeroBanner } from '../lib/types';

export type BannerContent = Pick<HeroBanner, 'tag' | 'title' | 'highlight' | 'description' | 'image' | 'overlay'> &
  Partial<Pick<HeroBanner, 'price' | 'priceMode' | 'priceUnit' | 'priceNote'>>;

/** Façons d'afficher le prix : libellé (admin), texte avant et après le montant, précision par défaut */
export const PRICE_MODES: { key: BannerPriceMode; label: string; icon: string; prefix: string; suffix: string; note?: string }[] = [
  { key: 'from', label: 'À partir de', icon: 'bi-arrow-up-right', prefix: 'À partir de', suffix: '' },
  { key: 'quantity', label: 'Selon la quantité', icon: 'bi-bar-chart-steps', prefix: 'Dès', suffix: '/ pièce', note: 'Prix dégressif selon la quantité' },
  { key: 'unit', label: 'Par pièce', icon: 'bi-box', prefix: '', suffix: '/ pièce' },
  { key: 'm2', label: 'Par m²', icon: 'bi-aspect-ratio', prefix: '', suffix: '/ m²' },
  { key: 'fixed', label: 'Prix fixe', icon: 'bi-tag', prefix: 'Prix', suffix: '' },
  { key: 'custom', label: 'Autre unité', icon: 'bi-pencil', prefix: '', suffix: '' },
];

const amountFormat = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

/** Texte du prix sur une ligne (liste admin) ; null s'il n'y a pas de prix */
export function priceSummary(b: BannerContent): string | null {
  if (b.price === null || b.price === undefined) return null;
  const mode = PRICE_MODES.find((m) => m.key === b.priceMode) ?? PRICE_MODES[0];
  const suffix = mode.key === 'custom' ? (b.priceUnit?.trim() ? `/ ${b.priceUnit.trim()}` : '') : mode.suffix;
  return [mode.prefix, `${amountFormat.format(b.price)} DH`, suffix].filter(Boolean).join(' ');
}

/** Encart prix de la bannière (affiché seulement si un montant est saisi) */
function BannerPrice({ banner, delay }: { banner: BannerContent; delay: number }) {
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
const ROTATE_MS = 7000;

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
      <BannerPrice banner={banner} delay={0.55 + all.length * 0.09} />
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

  return (
    <section
      className={`hero hero-home py-4 py-lg-5${current?.image && ready ? ' has-image' : ''}`}
      style={ready && current ? bannerBackground(current) : undefined}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <Container className="py-lg-3">
        <Row className="align-items-center g-5">
          <Col lg={aside ? 6 : 8} className="hero-copy">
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
