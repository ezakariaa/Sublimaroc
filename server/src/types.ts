export type UserRole = 'admin' | 'user';

/** Collection `users` : un document par utilisateur, identifiant = e-mail en minuscules */
export interface UserProfile {
  id: string; // = email
  email: string;
  uid: string;
  displayName?: string;
  phone?: string;
  city?: string;
  address?: string;
  photoURL?: string;
  provider?: string; // password, google.com…
  role: UserRole;
  createdAt: string;
  updatedAt: string;
  lastSeenAt: string;
}

export interface OptionValue {
  label: string;
  priceDelta?: number;
  /** Couleur hexadécimale pour l'affichage en pastille (options de type "color") */
  hex?: string;
  /** Icône Bootstrap Icons (sans « bi- ») pour les options hors couleurs */
  icon?: string;
  /** photos affichées sur la fiche quand cette valeur est choisie */
  images?: string[];
}

export interface ProductOption {
  name: string;
  type?: 'select' | 'color';
  values: OptionValue[];
}

/** Façon d'afficher le prix d'une bannière */
export type BannerPriceMode = 'from' | 'quantity' | 'unit' | 'm2' | 'fixed' | 'custom';

/** Zone tarifaire d'un transporteur : des villes au même prix */
export interface CarrierZone {
  id: string;
  cities: string[];
  price: number;
  /** délai propre à la zone ; vide = délai par défaut du transporteur */
  delay: string;
}

/** Transporteur (collection `carriers`) */
export interface Carrier {
  id: string;
  name: string;
  description: string;
  /** délai par défaut, ex. « 24 à 48 h » */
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

/** Bannière du hero de l'accueil (collection `banners`) */
export interface HeroBanner {
  id: string;
  /** Petite étiquette au-dessus du titre (« Atelier d’impression au Maroc ») */
  tag: string;
  /** Début du titre, en blanc */
  title: string;
  /** Fin du titre, en dégradé animé */
  highlight: string;
  description: string;
  /** Prix affiché (null : pas de prix) */
  price: number | null;
  priceMode: BannerPriceMode;
  priceUnit: string;
  priceNote: string;
  priceStyle: 'card' | 'stamp' | 'tag' | 'ribbon';
  /** Image de fond (`/api/files/...`) ; vide : fond par défaut */
  image: string;
  /** Assombrissement de l'image, en % */
  overlay: number;
  active: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
}

/** Option de la bibliothèque (collection `options`), copiée dans les produits */
export interface OptionSet {
  id: string;
  name: string;
  type: 'select' | 'color';
  values: { label: string; hex?: string; icon?: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface QuantityTier {
  min: number;
  /** Prix unitaire à partir de cette quantité */
  price: number;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  description?: string;
  icon?: string; // nom d'icône bootstrap-icons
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

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'in_production'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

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

export type PaymentKind = 'cod' | 'transfer' | 'other';

/** Mode de paiement (collection `paymentMethods`) */
export interface PaymentMethod {
  id: string;
  name: string;
  description: string;
  kind: PaymentKind;
  /** classe Bootstrap Icons, ex. bi-cash */
  icon: string;
  /** indications données au client après la commande (RIB, numéro de compte…) */
  instructions: string;
  active: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface Order {
  id: string;
  number: string;
  userId?: string;
  items: OrderItem[];
  customer: { name: string; phone: string; email?: string; city: string; address: string };
  note?: string;
  /** nature du paiement : à la livraison, virement / versement, ou autre (Cash Plus, Wafacash…) */
  paymentMethod: PaymentKind;
  /** mode de paiement choisi (absent sur les commandes d'avant les modes de paiement) */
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
  userId?: string;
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
  updatedAt: string;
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
  /** Identifiant commun de l'entreprise (Maroc) */
  ice?: string;
  notes?: string;
  /** Logo du fournisseur : /api/files/{id} (base64 dans Firestore) */
  logo?: string;
  createdAt: string;
  updatedAt: string;
}

export type PurchaseItemType = 'produit' | 'consommable';
export type PurchasePayment = 'paye' | 'partiel' | 'a-payer';

export interface PurchaseItem {
  type: PurchaseItemType;
  label: string;
  /** produit du catalogue (obligatoire pour un article de type produit) */
  productId?: string;
  categoryId?: string;
  subcategoryId?: string;
  /** variante achetée : nom de l'option → valeur (ex. { Anse: 'Rouge' }) */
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
  /** date d'achat AAAA-MM-JJ */
  date: string;
  supplierId?: string;
  /** nom du fournisseur, recopié pour l'affichage */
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


/** Mouvement manuel de stock (collection `stockMovements`) */
export interface StockMovement {
  id: string;
  /** clé de l'article (voir stockKey) */
  key: string;
  label: string;
  /** sortie : quantité retirée ; entree / inventaire : écart ajouté (peut être négatif pour un inventaire) */
  kind: 'sortie' | 'entree' | 'inventaire';
  quantity: number;
  reason?: string;
  note?: string;
  date: string;
  createdAt: string;
}

/** Seuil d'alerte d'un article (collection `stockSettings`, id = clé de l'article) */
export interface StockSetting {
  id: string;
  minQty: number;
  updatedAt: string;
}

/** Modèle de message envoyé au client à un changement de statut (collection `messageTemplates`, id = statut) */
export interface MessageTemplate {
  id: OrderStatus;
  status: OrderStatus;
  enabled: boolean;
  body: string;
  /** texte proposé par défaut, jamais modifié */
  isDefault?: boolean;
  updatedAt?: string;
}

/** Message envoyé (ou à envoyer) à un client (collection `messages`) */
export interface CustomerMessage {
  id: string;
  orderId: string;
  orderNumber: string;
  status: OrderStatus;
  customerName: string;
  /** numéro international sans + (ex. 212612345678) */
  phone: string;
  body: string;
  /** whatsapp-api : envoi automatique ; manuel : envoi en un clic depuis l'admin */
  channel: 'whatsapp-api' | 'manuel';
  state: 'sent' | 'to_send' | 'failed';
  error?: string;
  createdAt: string;
  sentAt?: string;
}
