import { config } from '../config.js';
import { store } from './store.js';
import { nowIso } from './slug.js';
import type { CustomerMessage, MessageTemplate, Order, OrderStatus } from '../types.js';

/** Textes proposés par défaut, modifiables dans Admin → Messages clients */
export const DEFAULT_TEMPLATES: Record<OrderStatus, { enabled: boolean; body: string }> = {
  pending: {
    enabled: true,
    body: 'Bonjour {prenom} 👋\nMerci pour votre commande {commande} chez SubliMaroc ({total}).\nNous vous appelons très vite pour la confirmer.\nSuivi : {lien}',
  },
  confirmed: {
    enabled: true,
    body: 'Bonjour {prenom},\nVotre commande {commande} est confirmée ✅\nArticles : {articles}\nTotal à régler à la livraison : {total}.\nMerci pour votre confiance !',
  },
  in_production: {
    enabled: true,
    body: 'Bonne nouvelle {prenom} 🎨\nVotre commande {commande} est en cours de production dans notre atelier. Nous vous prévenons dès son expédition.',
  },
  shipped: {
    enabled: true,
    body: 'Bonjour {prenom} 🚚\nVotre commande {commande} a été expédiée vers {ville}.\n{suivi}\nPréparez {total} pour le livreur. Suivi : {lien}',
  },
  delivered: {
    enabled: true,
    body: 'Bonjour {prenom},\nVotre commande {commande} a bien été livrée 🎉\nMerci d’avoir choisi SubliMaroc ! Votre avis compte : répondez à ce message pour nous le donner.',
  },
  cancelled: {
    enabled: false,
    body: 'Bonjour {prenom},\nVotre commande {commande} a été annulée. {suivi}\nPour toute question, répondez simplement à ce message.',
  },
};

const STATUSES = Object.keys(DEFAULT_TEMPLATES) as OrderStatus[];

/** Modèles enregistrés (collection `messageTemplates`, id = statut), complétés par les textes par défaut */
export async function getTemplates(): Promise<MessageTemplate[]> {
  const saved = new Map((await store.list<MessageTemplate>('messageTemplates')).map((t) => [t.id, t]));
  return STATUSES.map((status) => {
    const t = saved.get(status);
    return t ? { ...t, status } : { id: status, status, ...DEFAULT_TEMPLATES[status], isDefault: true };
  });
}

const formatDh = (n: number) => `${n.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} DH`;
export const siteUrl = () => (process.env.SITE_URL || config.clientOrigin[0] || '').replace(/\/$/, '');

/** Remplace les variables {prenom}, {commande}… par les données de la commande */
export function renderMessage(body: string, order: Order, note?: string) {
  const name = order.customer.name.trim();
  const vars: Record<string, string> = {
    prenom: name.split(/\s+/)[0] ?? name,
    nom: name,
    commande: order.number,
    total: formatDh(order.total),
    articles: order.items.map((i) => `${i.name} ×${i.qty}`).join(', '),
    ville: order.customer.city,
    adresse: order.customer.address,
    suivi: note?.trim() ?? '',
    lien: `${siteUrl()}/suivi?number=${order.number}`,
  };
  return body
    .replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? vars[k]! : m))
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Numéro marocain au format international, sans + (ex. 212612345678) */
export const intlPhone = (phone: string) => phone.replace(/[^\d+]/g, '').replace(/^\+/, '').replace(/^00/, '').replace(/^0/, '212');

/** Envoi automatique possible : identifiants WhatsApp Business (Cloud API) renseignés */
export const autoSendEnabled = () => Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID);

async function sendWhatsApp(to: string, text: string) {
  const res = await fetch(`https://graph.facebook.com/v21.0/${process.env.WHATSAPP_PHONE_ID}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'text', text: { body: text, preview_url: true } }),
    signal: AbortSignal.timeout(10_000),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
  if (!res.ok) throw new Error(data.error?.message ?? `WhatsApp a refusé le message (HTTP ${res.status})`);
}

/**
 * Message au client lors d'un changement de statut : envoyé automatiquement si WhatsApp Business est configuré,
 * sinon enregistré « à envoyer » pour un envoi en un clic depuis l'admin. Ne bloque jamais la commande.
 */
export async function notifyOrderStatus(order: Order, status: OrderStatus, note?: string): Promise<CustomerMessage | null> {
  try {
    const template = (await getTemplates()).find((t) => t.status === status);
    if (!template?.enabled || !template.body.trim()) return null;
    const message: Omit<CustomerMessage, 'id'> = {
      orderId: order.id,
      orderNumber: order.number,
      status,
      customerName: order.customer.name,
      phone: intlPhone(order.customer.phone),
      body: renderMessage(template.body, order, note),
      channel: autoSendEnabled() ? 'whatsapp-api' : 'manuel',
      state: 'to_send',
      createdAt: nowIso(),
    };
    if (autoSendEnabled()) {
      try {
        await sendWhatsApp(message.phone, message.body);
        message.state = 'sent';
        message.sentAt = nowIso();
      } catch (e) {
        message.state = 'failed';
        message.error = (e as Error).message.slice(0, 300);
      }
    }
    return await store.create<Omit<CustomerMessage, 'id'>>('messages', message);
  } catch (e) {
    console.error('Message client non créé :', e);
    return null;
  }
}
