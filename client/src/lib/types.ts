export type UserRole = 'admin' | 'user';

export interface UserProfile {
  id: string; // = email
  email: string;
  uid: string;
  displayName?: string;
  phone?: string;
  city?: string;
  address?: string;
  photoURL?: string;
  provider?: string;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
  lastSeenAt: string;
}

export interface OptionValue {
  label: string;
  priceDelta?: number;
  hex?: string;
  /** Icône Bootstrap Icons (sans « bi- ») pour les options hors couleurs */
  icon?: string;
  /** photos affichées sur la fiche quand cette valeur est choisie */
  images?: string[];
}

export interface OptionSet {
  id: string;
  name: string;
  type: 'select' | 'color';
  values: { label: string; hex?: string; icon?: string }[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ProductOption {
  name: string;
  type?: 'select' | 'color';
  values: OptionValue[];
}

export interface QuantityTier {
  min: number;
  price: number;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  description?: string;
  icon?: string;
  image?: string;
  order: number;
  active: boolean;
}

/** Sous-catégorie : titre de groupe dans le méga-menu, rattachée à une catégorie */
export interface Subcategory {
  id: string;
  categoryId: string;
  slug: string;
  name: string;
  order: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  shortDescription?: string;
  description: string;
  categoryId: string;
  /** sous-catégorie facultative ('' = aucune) */
  subcategoryId?: string;
  /** shop : prêt à vendre ; print : à imprimer (voir productKind) */
  kind?: ProductKind;
  images: string[];
  basePrice: number;
  compareAtPrice?: number;
  options: ProductOption[];
  quantityTiers: QuantityTier[];
  minQty: number;
  personalization: { text: boolean; image: boolean; textLabel?: string };
  productionDays?: string;
  tags: string[];
  featured: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export type OrderStatus = 'pending' | 'confirmed' | 'in_production' | 'shipped' | 'delivered' | 'cancelled';

export interface OrderItem {
  productId: string;
  slug: string;
  name: string;
  image?: string;
  options: Record<string, string>;
  customText?: string;
  customImageUrl?: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
}

export interface Order {
  id: string;
  number: string;
  userId?: string;
  items: OrderItem[];
  customer: { name: string; phone: string; email?: string; city: string; address: string };
  note?: string;
  paymentMethod: PaymentKind;
  /** mode de paiement choisi (absent sur les anciennes commandes) */
  payment?: { id: string; name: string; instructions?: string };
  subtotal: number;
  shipping: number;
  /** transporteur choisi par le client (absent sur les commandes d'avant les transporteurs) */
  carrier?: { id: string; name: string; delay: string; trackingUrl?: string };
  total: number;
  status: OrderStatus;
  history: { status: OrderStatus; at: string; note?: string }[];
  createdAt: string;
  updatedAt: string;
}

export type QuoteStatus = 'new' | 'quoted' | 'accepted' | 'rejected' | 'done';
export type QuoteService = 'impression-3d' | 'sublimation' | 'impression-demande' | 'grand-format' | 'autre';

export interface Quote {
  id: string;
  number: string;
  service: QuoteService;
  /** catégorie d'où vient la demande, ex. « Carterie » */
  category?: string;
  name: string;
  phone: string;
  email?: string;
  city?: string;
  quantity: number;
  details: string;
  files: { name: string; url: string }[];
  specs?: Record<string, string | number>;
  estimate?: number;
  quotedPrice?: number;
  adminNote?: string;
  status: QuoteStatus;
  createdAt: string;
}

export interface ShopMeta {
  demoMode: boolean;
  whatsapp: string;
  shippingFee: number;
  freeShippingThreshold: number;
}

export type ProductKind = 'shop' | 'print';

/**
 * Type de produit : « shop » = article prêt à vendre en boutique, « print » = produit proposé à l'impression.
 * Les produits créés avant ce champ sont classés d'après leur catégorie.
 */
export const productKind = (p: { kind?: ProductKind; categoryId: string }): ProductKind =>
  p.kind ?? (p.categoryId === 'cadeaux-personnalises' ? 'shop' : 'print');

/** Fournisseur (collection `suppliers`) */
export interface Supplier {
  id: string;
  name: string;
  contact?: string;
  phone?: string;
  email?: string;
  address?: string;
  city?: string;
  ice?: string;
  notes?: string;
  /** Logo : /api/files/{id} */
  logo?: string;
  createdAt: string;
  updatedAt: string;
}

export type PurchaseItemType = 'produit' | 'consommable';
export type PurchasePayment = 'paye' | 'partiel' | 'a-payer';

export interface PurchaseItem {
  type: PurchaseItemType;
  label: string;
  productId?: string;
  categoryId?: string;
  subcategoryId?: string;
  options?: Record<string, string>;
  unit: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

/** Achat de produits ou de consommables (collection `purchases`) */
export interface Purchase {
  id: string;
  number: string;
  date: string;
  supplierId?: string;
  supplierName: string;
  invoiceRef?: string;
  items: PurchaseItem[];
  subtotal: number;
  shipping: number;
  total: number;
  paymentStatus: PurchasePayment;
  amountPaid: number;
  paymentMethod?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

/** Article en stock, calculé par le serveur à partir des achats, ventes et mouvements */
export interface StockItem {
  key: string;
  label: string;
  type: PurchaseItemType;
  productId?: string;
  subcategoryId?: string;
  /** variante suivie (ex. { Anse: 'Rouge' }) */
  options?: Record<string, string>;
  unit: string;
  purchased: number;
  sold: number;
  used: number;
  adjusted: number;
  quantity: number;
  avgCost: number;
  value: number;
  lastPurchase?: string;
  lastPrice?: number;
  suppliers: string[];
  minQty: number;
  status: 'ok' | 'low' | 'out';
}

export interface StockHistoryRow {
  id: string;
  date: string;
  kind: 'achat' | 'vente' | 'sortie' | 'entree' | 'inventaire';
  quantity: number;
  label: string;
  ref?: string;
  unitPrice?: number;
  removable?: boolean;
}

/** Modèle de message envoyé au client à un changement de statut */
export interface MessageTemplate {
  id: OrderStatus;
  status: OrderStatus;
  enabled: boolean;
  body: string;
  isDefault?: boolean;
  updatedAt?: string;
}

/** Message envoyé (ou à envoyer) à un client */
export interface CustomerMessage {
  id: string;
  orderId: string;
  orderNumber: string;
  status: OrderStatus;
  customerName: string;
  phone: string;
  body: string;
  channel: 'whatsapp-api' | 'manuel';
  state: 'sent' | 'to_send' | 'failed';
  error?: string;
  createdAt: string;
  sentAt?: string;
}

/** Bannière du hero de l'accueil (collection `banners`) */
export type BannerPriceMode = 'from' | 'quantity' | 'unit' | 'm2' | 'fixed' | 'custom';

export interface HeroBanner {
  id: string;
  tag: string;
  title: string;
  highlight: string;
  description: string;
  price: number | null;
  priceMode: BannerPriceMode;
  priceUnit: string;
  priceNote: string;
  priceStyle: 'card' | 'stamp' | 'tag' | 'ribbon';
  image: string;
  overlay: number;
  active: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
}

/** Zone tarifaire d'un transporteur : des villes au même prix */
export interface CarrierZone {
  id: string;
  cities: string[];
  price: number;
  /** délai propre à la zone ; vide = délai par défaut du transporteur */
  delay: string;
}

export type PaymentKind = 'cod' | 'transfer' | 'other';

/** Mode de paiement (collection `paymentMethods`) */
export interface PaymentMethod {
  id: string;
  name: string;
  description: string;
  kind: PaymentKind;
  icon: string;
  instructions: string;
  active: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
}

/** Transporteur (collection `carriers`) */
export interface Carrier {
  id: string;
  name: string;
  description: string;
  delay: string;
  /** livraison offerte dès ce montant de panier (DH) ; null = jamais */
  freeFrom: number | null;
  zones: CarrierZone[];
  /** lien de suivi ; {tracking} est remplacé par le numéro du colis */
  trackingUrl: string;
  active: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
}
