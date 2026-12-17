import { api } from './api';
import { whatsappLink } from './format';
import type { CustomerMessage, OrderStatus } from './types';

/** Variables utilisables dans les messages, avec un exemple pour l'aperçu */
export const MESSAGE_VARIABLES: { key: string; label: string; sample: string }[] = [
  { key: 'prenom', label: 'Prénom', sample: 'Salma' },
  { key: 'nom', label: 'Nom complet', sample: 'Salma Bennani' },
  { key: 'commande', label: 'N° de commande', sample: 'SM2600042' },
  { key: 'total', label: 'Total', sample: '1 275 DH' },
  { key: 'articles', label: 'Articles', sample: 'Mug magique ×12, T-shirt personnalisé ×3' },
  { key: 'ville', label: 'Ville', sample: 'Casablanca' },
  { key: 'adresse', label: 'Adresse', sample: '12 rue Ibn Battouta, Maarif' },
  { key: 'suivi', label: 'Note / n° de suivi', sample: 'Colis Amana n° RR123456MA' },
  { key: 'lien', label: 'Lien de suivi', sample: '/suivi?number=SM2600042' },
];

/** Titre de chaque message */
export const MESSAGE_TITLES: Record<OrderStatus, string> = {
  pending: 'Commande reçue',
  confirmed: 'Commande confirmée',
  in_production: 'En production',
  shipped: 'Commande expédiée',
  delivered: 'Commande livrée',
  cancelled: 'Commande annulée',
};

/** Quand le message part */
export const MESSAGE_TRIGGERS: Record<OrderStatus, string> = {
  pending: 'Dès que le client passe sa commande',
  confirmed: 'Quand vous confirmez la commande',
  in_production: 'Quand vous lancez la production',
  shipped: 'Quand vous expédiez la commande',
  delivered: 'Quand la commande est livrée',
  cancelled: 'Quand la commande est annulée',
};

/** Aperçu d'un message avec des données d'exemple */
export function previewMessage(body: string, siteUrl = '') {
  return body
    .replace(/\{(\w+)\}/g, (m, k: string) => {
      const v = MESSAGE_VARIABLES.find((x) => x.key === k);
      if (!v) return m;
      return k === 'lien' ? `${siteUrl || window.location.origin}${v.sample}` : v.sample;
    })
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Ouvre WhatsApp avec le message prêt, puis le marque comme envoyé */
export async function sendByWhatsApp(m: Pick<CustomerMessage, 'id' | 'phone' | 'body'>) {
  window.open(whatsappLink(m.phone, m.body), '_blank', 'noopener');
  await api.patch(`/messages/${m.id}/sent`, {});
}
