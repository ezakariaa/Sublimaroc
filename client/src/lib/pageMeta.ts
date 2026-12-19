import { useEffect } from 'react';

const SITE = 'SubliMaroc';
const DEFAULT_DESC =
  'Impression personnalisée au Maroc : sublimation, textile, impression 3D, cartes de visite, roll-up et grand format. Dès 1 pièce, livraison partout au Maroc et paiement à la livraison.';

function setMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.content = content;
}

function setCanonical(href: string) {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.rel = 'canonical';
    document.head.appendChild(el);
  }
  el.href = href;
}

/** Titre, description et aperçu de partage (Google, WhatsApp, Facebook) de la page */
export function usePageMeta(title: string | null, description?: string, image?: string) {
  useEffect(() => {
    if (title === null) return;
    const full = title ? `${title} — ${SITE}` : `${SITE} — Impression personnalisée au Maroc`;
    const desc = (description || DEFAULT_DESC).replace(/\s+/g, ' ').trim().slice(0, 160);
    document.title = full;
    setMeta('name', 'description', desc);
    setMeta('property', 'og:title', full);
    setMeta('property', 'og:description', desc);
    setMeta('property', 'og:type', 'website');
    setMeta('property', 'og:url', location.origin + location.pathname);
    if (image && /^https?:/.test(image)) setMeta('property', 'og:image', image);
    setCanonical(location.origin + location.pathname);
  }, [title, description, image]);
}
