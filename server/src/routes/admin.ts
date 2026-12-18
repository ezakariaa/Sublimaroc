import { Router } from 'express';
import { store } from '../lib/store.js';
import { round2 } from '../lib/pricing.js';
import { requireAdmin } from '../middleware/auth.js';
import { productKind } from '../types.js';
import { computeStock } from '../lib/stock.js';
import type { Order, Product, Purchase, Quote, UserProfile } from '../types.js';

export const adminRouter = Router();
adminRouter.use(requireAdmin);

adminRouter.get('/stats', async (_req, res) => {
  const [orders, products, quotes, users, optionSets, purchases] = await Promise.all([
    store.list<Order>('orders'),
    store.list<Product>('products'),
    store.list<Quote>('quotes'),
    store.list<UserProfile>('users'),
    store.list('options'),
    store.list<Purchase>('purchases'),
  ]);
  const messages = await store.list<{ state: string }>('messages');
  const banners = await store.list<{ active: boolean }>('banners');
  const carriers = await store.list<{ active: boolean }>('carriers');
  const paymentMethods = await store.list<{ active: boolean }>('paymentMethods');
  const stock = await computeStock();
  const valid = orders.filter((o) => o.status !== 'cancelled');
  const monthKey = new Date().toISOString().slice(0, 7);
  const byStatus: Record<string, number> = {};
  for (const o of orders) byStatus[o.status] = (byStatus[o.status] ?? 0) + 1;

  // Ventes des 30 derniers jours
  const days: { date: string; total: number; count: number }[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
    const dayOrders = valid.filter((o) => o.createdAt.startsWith(d));
    days.push({ date: d, total: round2(dayOrders.reduce((s, o) => s + o.total, 0)), count: dayOrders.length });
  }

  res.json({
    revenueTotal: round2(valid.reduce((s, o) => s + o.total, 0)),
    revenueMonth: round2(valid.filter((o) => o.createdAt.startsWith(monthKey)).reduce((s, o) => s + o.total, 0)),
    ordersCount: orders.length,
    pendingOrders: byStatus.pending ?? 0,
    carriersCount: carriers.length,
    carriersActive: carriers.filter((c) => c.active).length,
    paymentMethodsCount: paymentMethods.length,
    paymentMethodsActive: paymentMethods.filter((m) => m.active).length,
    byStatus,
    productsCount: products.length,
    activeProducts: products.filter((p) => p.active).length,
    shopProducts: products.filter((p) => productKind(p) === 'shop').length,
    printProducts: products.filter((p) => productKind(p) === 'print').length,
    newQuotes: quotes.filter((q) => q.status === 'new').length,
    quotesCount: quotes.length,
    usersCount: users.length,
    optionsCount: optionSets.length,
    bannersActive: banners.filter((b) => b.active).length,
    purchasesMonth: round2(purchases.filter((p) => p.date.startsWith(monthKey)).reduce((s, p) => s + p.total, 0)),
    purchasesCount: purchases.length,
    stockItems: stock.length,
    stockAlerts: stock.filter((i) => i.status !== 'ok').length,
    messagesToSend: messages.filter((m) => m.state !== 'sent').length,
    messagesSent: messages.filter((m) => m.state === 'sent').length,
    last30Days: days,
    recentOrders: orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6),
  });
});
