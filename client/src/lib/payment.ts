import type { Order, PaymentKind, PaymentMethod } from './types';

/** Modes proposés quand l'administrateur n'en a configuré aucun (comportement d'origine) */
export const DEFAULT_PAYMENT_METHODS: PaymentMethod[] = [
  {
    id: 'cod',
    name: 'Paiement à la livraison',
    description: 'Payez en espèces à la réception de votre colis.',
    kind: 'cod',
    icon: 'bi-cash-coin',
    instructions: '',
    active: true,
    order: 0,
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'transfer',
    name: 'Virement bancaire',
    description: 'Le RIB vous est communiqué lors de la confirmation.',
    kind: 'transfer',
    icon: 'bi-bank',
    instructions: '',
    active: true,
    order: 1,
    createdAt: '',
    updatedAt: '',
  },
];

export const PAYMENT_KINDS: Record<PaymentKind, { label: string; hint: string; icon: string }> = {
  cod: { label: 'À la livraison', hint: 'Le client paie le livreur à la réception.', icon: 'bi-cash-coin' },
  transfer: { label: 'Virement / versement', hint: 'Le client paie avant l’expédition, sur votre compte.', icon: 'bi-bank' },
  other: { label: 'Autre', hint: 'Cash Plus, Wafacash, carte, paiement mobile…', icon: 'bi-wallet2' },
};

/** Nom du mode de paiement d'une commande (y compris les commandes d'avant les modes configurables) */
export function paymentName(order: Pick<Order, 'paymentMethod' | 'payment'>): string {
  if (order.payment?.name) return order.payment.name;
  return order.paymentMethod === 'cod' ? 'Paiement à la livraison' : order.paymentMethod === 'transfer' ? 'Virement bancaire' : 'Autre paiement';
}

export function paymentIcon(order: Pick<Order, 'paymentMethod'>): string {
  return PAYMENT_KINDS[order.paymentMethod]?.icon ?? 'bi-wallet2';
}
