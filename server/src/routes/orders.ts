import { Router } from 'express';
import { z } from 'zod';
import { store } from '../lib/store.js';
import { nowIso } from '../lib/slug.js';
import { computeUnitPrice, round2 } from '../lib/pricing.js';
import { defaultShipping, shippingQuote } from '../lib/shipping.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import type { Carrier, Order, OrderItem, OrderStatus, PaymentKind, PaymentMethod, Product } from '../types.js';
import { notifyOrderStatus } from '../lib/notify.js';

export const ordersRouter = Router();

const phoneRegex = /^(\+212|00212|0)[5-7]\d{8}$/;

const createOrderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        qty: z.coerce.number().int().min(1).max(10000),
        options: z.record(z.string()).default({}),
        customText: z.string().max(500).optional(),
        customImageUrl: z.string().max(1000).optional(),
      }),
    )
    .min(1, 'Le panier est vide'),
  customer: z.object({
    name: z.string().min(3, 'Nom requis'),
    phone: z
      .string()
      .transform((s) => s.replace(/[\s.-]/g, ''))
      .refine((s) => phoneRegex.test(s), 'Numéro marocain invalide (ex: 06 12 34 56 78)'),
    email: z.string().email().optional().or(z.literal('')),
    city: z.string().min(2, 'Ville requise'),
    address: z.string().min(5, 'Adresse requise'),
  }),
  note: z.string().max(1000).optional(),
  /** identifiant du mode de paiement choisi ; « cod » / « transfer » quand aucun mode n'est configuré */
  paymentMethod: z.string().trim().max(80).default('cod'),
  /** transporteur choisi ; obligatoire dès qu'au moins un transporteur est actif */
  carrierId: z.string().max(80).optional(),
});

/** Création de commande : les prix sont TOUJOURS recalculés côté serveur */
ordersRouter.post('/', async (req, res) => {
  const data = createOrderSchema.parse(req.body);
  const items: OrderItem[] = [];
  for (const line of data.items) {
    const product = await store.get<Product>('products', line.productId);
    if (!product || !product.active) throw new HttpError(400, 'Un produit du panier n’est plus disponible');
    if (line.qty < (product.minQty ?? 1)) {
      throw new HttpError(400, `Quantité minimale pour ${product.name} : ${product.minQty}`);
    }
    const unitPrice = computeUnitPrice(product, line.qty, line.options);
    items.push({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      image: product.images?.[0],
      options: line.options,
      customText: product.personalization?.text ? line.customText : undefined,
      customImageUrl: product.personalization?.image ? line.customImageUrl : undefined,
      qty: line.qty,
      unitPrice,
      lineTotal: round2(unitPrice * line.qty),
    });
  }
  const subtotal = round2(items.reduce((s, i) => s + i.lineTotal, 0));
  // Livraison : prix du transporteur choisi pour la ville du client, jamais celui envoyé par le navigateur.
  // Sans transporteur actif, on garde le forfait d'origine (SHIPPING_FEE / FREE_SHIPPING_THRESHOLD).
  const carriers = (await store.list<Carrier>('carriers')).filter((c) => c.active);
  let shipping = defaultShipping(subtotal);
  let carrier: Order['carrier'];
  if (carriers.length > 0) {
    const chosen = carriers.find((c) => c.id === data.carrierId);
    if (!chosen) throw new HttpError(400, 'Choisissez un mode de livraison.');
    const quote = shippingQuote(chosen, data.customer.city, subtotal);
    if (!quote) {
      throw new HttpError(400, `${chosen.name} ne livre pas à ${data.customer.city}. Choisissez un autre transporteur ou vérifiez la ville.`);
    }
    shipping = quote.price;
    carrier = { id: chosen.id, name: chosen.name, delay: quote.delay, trackingUrl: chosen.trackingUrl || undefined };
  }
  // Paiement : un des modes actifs de l'admin ; sans mode configuré, à la livraison ou virement
  const methods = (await store.list<PaymentMethod>('paymentMethods')).filter((m) => m.active);
  let paymentMethod: PaymentKind = data.paymentMethod === 'transfer' ? 'transfer' : 'cod';
  let payment: Order['payment'];
  if (methods.length > 0) {
    const chosen = methods.find((m) => m.id === data.paymentMethod);
    if (!chosen) throw new HttpError(400, 'Choisissez un mode de paiement.');
    paymentMethod = chosen.kind;
    payment = { id: chosen.id, name: chosen.name, ...(chosen.instructions ? { instructions: chosen.instructions } : {}) };
  }
  const seq = await store.nextSequence('orders');
  const now = nowIso();
  const order: Omit<Order, 'id'> = {
    number: `SM${new Date().getFullYear().toString().slice(2)}${String(seq).padStart(5, '0')}`,
    userId: req.user?.uid,
    items,
    customer: { ...data.customer, email: data.customer.email || undefined },
    note: data.note,
    paymentMethod,
    ...(payment ? { payment } : {}),
    subtotal,
    shipping,
    ...(carrier ? { carrier } : {}),
    total: round2(subtotal + shipping),
    status: 'pending',
    history: [{ status: 'pending', at: now }],
    createdAt: now,
    updatedAt: now,
  };
  const created = await store.create('orders', order);
  // Accusé de réception au client (sans attendre l'envoi)
  void notifyOrderStatus(created as Order, 'pending');
  res.status(201).json(created);
});

ordersRouter.get('/mine', requireAuth, async (req, res) => {
  const orders = await store.list<Order>('orders', [['userId', req.user!.uid]]);
  res.json(orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
});

/** Suivi public : numéro de commande + téléphone */
ordersRouter.get('/track', async (req, res) => {
  const number = String(req.query.number ?? '').trim().toUpperCase();
  const phone = String(req.query.phone ?? '').replace(/[\s.-]/g, '');
  const [order] = await store.list<Order>('orders', [['number', number]]);
  if (!order || order.customer.phone.slice(-9) !== phone.slice(-9)) {
    throw new HttpError(404, 'Aucune commande trouvée avec ces informations');
  }
  res.json(order);
});

ordersRouter.get('/', requireAdmin, async (req, res) => {
  const status = req.query.status as OrderStatus | undefined;
  const orders = await store.list<Order>('orders', status ? [['status', status]] : []);
  res.json(orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
});

const statusSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'in_production', 'shipped', 'delivered', 'cancelled']),
  note: z.string().optional(),
});

ordersRouter.patch('/:id/status', requireAdmin, async (req, res) => {
  const id = String(req.params.id);
  const { status, note } = statusSchema.parse(req.body);
  const order = await store.get<Order>('orders', id);
  if (!order) throw new HttpError(404, 'Commande introuvable');
  const now = nowIso();
  await store.update('orders', id, {
    status,
    updatedAt: now,
    history: [...(order.history ?? []), { status, at: now, ...(note ? { note } : {}) }],
  });
  // Message au client seulement si le statut change réellement
  const message = status !== order.status ? await notifyOrderStatus({ ...order, status }, status, note) : null;
  res.json({ ok: true, message });
});
