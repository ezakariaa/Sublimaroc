import type { OrderStatus, QuoteStatus } from './types';

const mad = new Intl.NumberFormat('fr-MA', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

export const formatPrice = (n: number) => `${mad.format(n)} DH`;

export const formatDate = (iso: string, withTime = false) =>
  new Date(iso).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });

export const ORDER_STATUS: Record<OrderStatus, { label: string; bg: string; icon: string }> = {
  pending: { label: 'En attente', bg: 'warning', icon: 'hourglass-split' },
  confirmed: { label: 'Confirmée', bg: 'info', icon: 'check2-circle' },
  in_production: { label: 'En production', bg: 'primary', icon: 'gear' },
  shipped: { label: 'Expédiée', bg: 'secondary', icon: 'truck' },
  delivered: { label: 'Livrée', bg: 'success', icon: 'box-seam' },
  cancelled: { label: 'Annulée', bg: 'danger', icon: 'x-circle' },
};

export const ORDER_FLOW: OrderStatus[] = ['pending', 'confirmed', 'in_production', 'shipped', 'delivered'];

export const QUOTE_STATUS: Record<QuoteStatus, { label: string; bg: string }> = {
  new: { label: 'Nouveau', bg: 'warning' },
  quoted: { label: 'Devis envoyé', bg: 'info' },
  accepted: { label: 'Accepté', bg: 'success' },
  rejected: { label: 'Refusé', bg: 'danger' },
  done: { label: 'Terminé', bg: 'secondary' },
};

export const SERVICE_LABELS: Record<string, string> = {
  'impression-3d': 'Impression 3D',
  sublimation: 'Sublimation',
  'impression-demande': 'Textile / impression à la demande',
  'grand-format': 'Impression papier & grand format',
  autre: 'Autre demande',
};

/** Service du formulaire de devis correspondant à une catégorie (les catégories sont libres, les services fixes) */
export function serviceForCategory(c: { slug: string; name: string }): string {
  const key = `${c.slug} ${c.name}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (/3\s*d/.test(key)) return 'impression-3d';
  if (/sublimation|mug/.test(key)) return 'sublimation';
  if (/textile|demande|t-?shirt/.test(key)) return 'impression-demande';
  if (/goodies|accessoire|cadeau/.test(key)) return 'autre';
  return 'grand-format';
}

export function whatsappLink(number: string, text: string) {
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

/** Unité accordée à la quantité : 1 pièce, 3 pièces, 2 rouleaux (kg, m² et litres décimaux suivent la même règle) */
export function unitLabel(unit: string, quantity: number) {
  if (Math.abs(quantity) < 2 || /(kg|m²|s|x)$/i.test(unit)) return unit;
  return /eau$/i.test(unit) ? `${unit}x` : `${unit}s`;
}
