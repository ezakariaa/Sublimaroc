import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from './api';
import { ORDER_STATUS, QUOTE_STATUS, formatPrice } from './format';
import type { Order, Quote, StockItem } from './types';

export interface Notice {
  id: string;
  icon: string;
  tone: 'magenta' | 'cyan' | 'gold' | 'green' | 'red' | 'violet';
  title: string;
  text: string;
  /** date ISO ; vide pour une alerte sans date (stock) */
  at: string;
  to: string;
}

const DAY = 86400000;
const POLL_MS = 60000;

const ORDER_TONE: Record<string, Notice['tone']> = {
  pending: 'gold',
  confirmed: 'cyan',
  in_production: 'violet',
  shipped: 'cyan',
  delivered: 'green',
  cancelled: 'red',
};

const CLIENT_TEXT: Record<string, string> = {
  pending: 'Nous avons bien reçu votre commande.',
  confirmed: 'Votre commande est confirmée.',
  in_production: 'Votre commande est en cours de fabrication.',
  shipped: 'Votre colis est en route.',
  delivered: 'Votre commande a été livrée. Merci !',
  cancelled: 'Votre commande a été annulée.',
};

/** Administrateur : commandes à traiter, nouvelles demandes de devis, stock bas ou en rupture */
async function adminNotices(): Promise<Notice[]> {
  const [orders, quotes, stock] = await Promise.all([
    api.get<Order[]>('/orders?status=pending').catch(() => [] as Order[]),
    api.get<Quote[]>('/quotes').catch(() => [] as Quote[]),
    api.get<StockItem[]>('/stock').catch(() => [] as StockItem[]),
  ]);
  const list: Notice[] = [];
  for (const o of orders) {
    list.push({
      id: `o-${o.id}`,
      icon: 'bag-check',
      tone: 'magenta',
      title: `Nouvelle commande ${o.number}`,
      text: `${o.customer.name} · ${o.customer.city} · ${formatPrice(o.total)}`,
      at: o.createdAt,
      to: '/admin/commandes',
    });
  }
  for (const q of quotes.filter((x) => x.status === 'new')) {
    list.push({
      id: `q-${q.id}`,
      icon: 'file-earmark-text',
      tone: 'cyan',
      title: `Demande de devis ${q.number}`,
      text: `${q.name}${q.category ? ` · ${q.category}` : ''} · ${q.quantity} pièce${q.quantity > 1 ? 's' : ''}`,
      at: q.createdAt,
      to: '/admin/devis',
    });
  }
  for (const s of stock.filter((x) => x.status !== 'ok')) {
    const out = s.status === 'out';
    list.push({
      id: `s-${s.key}-${s.status}`,
      icon: out ? 'exclamation-octagon' : 'exclamation-triangle',
      tone: out ? 'red' : 'gold',
      title: out ? `Rupture : ${s.label}` : `Stock bas : ${s.label}`,
      text: out ? 'Plus aucune unité en stock.' : `Il reste ${s.quantity} ${s.unit} (seuil ${s.minQty}).`,
      at: '',
      to: '/admin/stock',
    });
  }
  return list;
}

/** Client : suivi de ses commandes et réponses à ses devis (30 derniers jours) */
async function clientNotices(): Promise<Notice[]> {
  const [orders, quotes] = await Promise.all([
    api.get<Order[]>('/orders/mine').catch(() => [] as Order[]),
    api.get<Quote[]>('/quotes/mine').catch(() => [] as Quote[]),
  ]);
  const since = Date.now() - 30 * DAY;
  const list: Notice[] = [];
  for (const o of orders) {
    const steps = o.history?.length ? o.history : [{ status: o.status, at: o.createdAt }];
    const last = steps[steps.length - 1];
    if (Date.parse(last.at) < since) continue;
    list.push({
      id: `o-${o.id}-${last.status}`,
      icon: ORDER_STATUS[last.status]?.icon ?? 'bag',
      tone: ORDER_TONE[last.status] ?? 'magenta',
      title: `Commande ${o.number} · ${ORDER_STATUS[last.status]?.label ?? last.status}`,
      text: CLIENT_TEXT[last.status] ?? '',
      at: last.at,
      to: '/espace/commandes',
    });
  }
  for (const q of quotes) {
    const at = (q as Quote & { updatedAt?: string }).updatedAt ?? q.createdAt;
    if (q.status === 'new' || Date.parse(at) < since) continue;
    list.push({
      id: `q-${q.id}-${q.status}`,
      icon: q.status === 'quoted' ? 'envelope-paper' : 'file-earmark-check',
      tone: q.status === 'rejected' ? 'red' : q.status === 'quoted' ? 'magenta' : 'green',
      title: `Devis ${q.number} · ${QUOTE_STATUS[q.status].label}`,
      text:
        q.status === 'quoted'
          ? `Votre devis est prêt${q.quotedPrice ? ` : ${formatPrice(q.quotedPrice)}` : ''}.`
          : 'Le statut de votre demande a changé.',
      at,
      to: '/espace/devis',
    });
  }
  return list;
}

interface Seen {
  ids: string[];
}

/**
 * Notifications de la cloche, recalculées chaque minute (onglet visible).
 * Une notification est « lue » une fois la cloche ouverte : la liste des notifications vues
 * est gardée dans le navigateur, par compte.
 */
export function useNotifications(user: { uid: string; email: string | null; admin: boolean } | null) {
  const seenKey = user ? `sm-notif-seen:${user.admin ? 'admin' : 'client'}:${user.email ?? user.uid}` : null;
  const [items, setItems] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(false);
  const [seen, setSeen] = useState<Seen>({ ids: [] });

  useEffect(() => {
    if (!seenKey) return setSeen({ ids: [] });
    try {
      const v = JSON.parse(localStorage.getItem(seenKey) ?? '{}');
      setSeen({ ids: Array.isArray(v.ids) ? v.ids : [] });
    } catch {
      setSeen({ ids: [] });
    }
  }, [seenKey]);

  const isAdmin = Boolean(user?.admin);
  const uid = user?.uid;
  const refresh = useCallback(async () => {
    if (!uid) return;
    setLoading(true);
    try {
      const list = isAdmin ? await adminNotices() : await clientNotices();
      // Les plus récentes d'abord ; les alertes de stock (sans date) après
      list.sort((a, b) => (b.at || '0').localeCompare(a.at || '0'));
      setItems(list.slice(0, 30));
    } finally {
      setLoading(false);
    }
  }, [uid, isAdmin]);

  useEffect(() => {
    setItems([]);
    if (!uid) return;
    refresh();
    const t = window.setInterval(() => document.visibilityState === 'visible' && refresh(), POLL_MS);
    return () => window.clearInterval(t);
  }, [uid, refresh]);

  const unreadIds = useMemo(() => new Set(items.filter((n) => !seen.ids.includes(n.id)).map((n) => n.id)), [items, seen]);

  const markAllRead = useCallback(() => {
    if (!seenKey || items.length === 0) return;
    // On garde aussi les anciennes, limitées, pour ne pas les refaire apparaître
    const ids = Array.from(new Set([...items.map((n) => n.id), ...seen.ids])).slice(0, 300);
    localStorage.setItem(seenKey, JSON.stringify({ ids }));
    setSeen({ ids });
  }, [seenKey, items, seen]);

  return { items, unreadIds, unreadCount: unreadIds.size, loading, refresh, markAllRead };
}
