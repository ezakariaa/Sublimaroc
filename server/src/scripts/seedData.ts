import { store } from '../lib/store.js';
import { nowIso } from '../lib/slug.js';
import type { Category, Product, ProductOption } from '../types.js';

const categories: Category[] = [
  { id: 'impression-3d', slug: 'impression-3d', name: 'Impression 3D', icon: 'box', order: 1, active: true,
    description: 'Figurines, déco, porte-clés, pièces techniques et prototypes imprimés en 3D.' },
  { id: 'sublimation', slug: 'sublimation', name: 'Sublimation', icon: 'cup-hot', order: 2, active: true,
    description: 'Mugs, coussins, puzzles, gourdes… personnalisés avec vos photos et textes.' },
  { id: 'impression-demande', slug: 'impression-demande', name: 'Textile à la demande', icon: 'person-bounding-box', order: 3, active: true,
    description: 'T-shirts, hoodies, tote bags et casquettes imprimés à l’unité ou en série.' },
  { id: 'cadeaux-personnalises', slug: 'cadeaux-personnalises', name: 'Cadeaux personnalisés', icon: 'gift', order: 4, active: true,
    description: 'Produits déjà personnalisés et idées cadeaux prêtes à offrir.' },
  { id: 'impression-papier', slug: 'impression-papier', name: 'Impression & grand format', icon: 'printer', order: 5, active: true,
    description: 'Cartes de visite, flyers, stickers, roll-up et bâches pour les pros.' },
];

const colorsPLA: ProductOption = {
  name: 'Couleur',
  type: 'color',
  values: [
    { label: 'Blanc', hex: '#f5f5f5' },
    { label: 'Noir', hex: '#1d1d1d' },
    { label: 'Rouge', hex: '#d62828' },
    { label: 'Bleu', hex: '#1d4ed8' },
    { label: 'Vert', hex: '#15803d' },
    { label: 'Or soie', hex: '#d4a72c', priceDelta: 10 },
  ],
};

const tshirtColors: ProductOption = {
  name: 'Couleur',
  type: 'color',
  values: [
    { label: 'Blanc', hex: '#ffffff' },
    { label: 'Noir', hex: '#111111', priceDelta: 10 },
    { label: 'Gris chiné', hex: '#9ca3af', priceDelta: 10 },
    { label: 'Bleu marine', hex: '#1e3a5f', priceDelta: 10 },
  ],
};

const sizes: ProductOption = {
  name: 'Taille',
  values: [{ label: 'S' }, { label: 'M' }, { label: 'L' }, { label: 'XL' }, { label: 'XXL', priceDelta: 15 }],
};

type SeedProduct = Omit<Product, 'id' | 'createdAt' | 'updatedAt' | 'active' | 'images' | 'tags' | 'minQty'> &
  Partial<Pick<Product, 'tags' | 'minQty'>>;

const products: SeedProduct[] = [
  {
    slug: 'porte-cles-personnalise-3d', name: 'Porte-clés personnalisé 3D', categoryId: 'impression-3d', kind: 'print',
    shortDescription: 'Votre prénom ou logo en relief, imprimé en 3D.',
    description: 'Porte-clés imprimé en PLA haute qualité avec votre texte ou logo en relief. Idéal pour cadeaux, événements et goodies d’entreprise. Anneau métallique inclus.',
    basePrice: 35, compareAtPrice: 45, options: [colorsPLA],
    quantityTiers: [{ min: 10, price: 28 }, { min: 50, price: 20 }, { min: 100, price: 15 }],
    personalization: { text: true, image: true, textLabel: 'Texte / prénom à imprimer' },
    productionDays: '2 à 4 jours', featured: true, tags: ['goodies', 'cadeau'],
  },
  {
    slug: 'lampe-lithophane-photo', name: 'Lampe lithophane photo', categoryId: 'impression-3d', kind: 'print',
    shortDescription: 'Votre photo révélée par la lumière.',
    description: 'Lithophane imprimée en 3D à partir de votre photo, montée sur socle LED. Un cadeau unique et émouvant.',
    basePrice: 249, options: [{ name: 'Forme', values: [{ label: 'Plate' }, { label: 'Cylindre', priceDelta: 50 }, { label: 'Cœur', priceDelta: 70 }] }],
    quantityTiers: [], personalization: { text: false, image: true }, productionDays: '3 à 5 jours', featured: true,
  },
  {
    slug: 'figurine-sur-mesure', name: 'Figurine sur mesure', categoryId: 'impression-3d', kind: 'print',
    shortDescription: 'Figurine imprimée en résine haute définition.',
    description: 'Impression résine 8K pour un niveau de détail exceptionnel. Envoyez votre fichier ou une référence, livrée brute ou peinte.',
    basePrice: 180, options: [
      { name: 'Hauteur', values: [{ label: '10 cm' }, { label: '15 cm', priceDelta: 90 }, { label: '20 cm', priceDelta: 200 }] },
      { name: 'Finition', values: [{ label: 'Brute (grise)' }, { label: 'Peinte à la main', priceDelta: 250 }] },
    ],
    quantityTiers: [], personalization: { text: false, image: true }, productionDays: '5 à 10 jours', featured: false,
  },
  {
    slug: 'mug-personnalise', name: 'Mug personnalisé', categoryId: 'sublimation', kind: 'print',
    shortDescription: 'Mug céramique 330 ml avec votre photo.',
    description: 'Mug en céramique blanche 330 ml personnalisé par sublimation : couleurs éclatantes, résistant au lave-vaisselle.',
    basePrice: 59, compareAtPrice: 75, options: [{ name: 'Modèle', values: [{ label: 'Blanc classique' }, { label: 'Intérieur coloré', priceDelta: 15 }, { label: 'Magique (thermo)', priceDelta: 30 }] }],
    quantityTiers: [{ min: 6, price: 49 }, { min: 24, price: 39 }, { min: 100, price: 32 }],
    personalization: { text: true, image: true }, productionDays: '24 à 48h', featured: true, tags: ['photo', 'cadeau'],
  },
  {
    slug: 'coussin-photo', name: 'Coussin photo 40×40', categoryId: 'sublimation', kind: 'print',
    shortDescription: 'Housse + garnissage, impression recto.',
    description: 'Coussin doux 40×40 cm avec housse zippée imprimée en sublimation. Garnissage inclus.',
    basePrice: 120, options: [{ name: 'Impression', values: [{ label: 'Recto' }, { label: 'Recto-verso', priceDelta: 40 }] }],
    quantityTiers: [{ min: 10, price: 99 }], personalization: { text: true, image: true }, productionDays: '2 à 3 jours', featured: false,
  },
  {
    slug: 'puzzle-photo', name: 'Puzzle photo personnalisé', categoryId: 'sublimation', kind: 'print',
    shortDescription: 'Puzzle avec votre photo, boîte incluse.',
    description: 'Puzzle cartonné imprimé avec votre photo préférée. Livré dans une boîte.',
    basePrice: 89, options: [{ name: 'Format', values: [{ label: 'A4 – 120 pièces' }, { label: 'A3 – 252 pièces', priceDelta: 40 }] }],
    quantityTiers: [], personalization: { text: false, image: true }, productionDays: '2 à 3 jours', featured: false,
  },
  {
    slug: 't-shirt-personnalise', name: 'T-shirt personnalisé', categoryId: 'impression-demande', kind: 'print',
    shortDescription: '100% coton, impression DTF durable.',
    description: 'T-shirt 100% coton 180 g/m², impression DTF résistante au lavage. Votre design, votre texte, à l’unité ou en série.',
    basePrice: 99, options: [tshirtColors, sizes, { name: 'Impression', values: [{ label: 'Devant' }, { label: 'Devant + dos', priceDelta: 40 }] }],
    quantityTiers: [{ min: 10, price: 79 }, { min: 50, price: 65 }],
    personalization: { text: true, image: true }, productionDays: '2 à 4 jours', featured: true, tags: ['textile'],
  },
  {
    slug: 'hoodie-personnalise', name: 'Hoodie personnalisé', categoryId: 'impression-demande', kind: 'print',
    shortDescription: 'Sweat à capuche molletonné 280 g/m².',
    description: 'Hoodie confortable et chaud, impression DTF ou broderie sur demande.',
    basePrice: 199, options: [tshirtColors, sizes], quantityTiers: [{ min: 10, price: 169 }],
    personalization: { text: true, image: true }, productionDays: '3 à 5 jours', featured: false,
  },
  {
    slug: 'tote-bag-personnalise', name: 'Tote bag personnalisé', categoryId: 'impression-demande', kind: 'print',
    shortDescription: 'Sac en coton naturel 38×42 cm.',
    description: 'Tote bag écologique en coton naturel, parfait pour événements et merchandising.',
    basePrice: 49, options: [], quantityTiers: [{ min: 25, price: 35 }, { min: 100, price: 27 }],
    personalization: { text: true, image: true }, productionDays: '2 à 4 jours', featured: false,
  },
  {
    slug: 'coffret-cadeau-maman', name: 'Coffret cadeau « Meilleure Maman »', categoryId: 'cadeaux-personnalises', kind: 'shop',
    shortDescription: 'Mug + coussin + porte-clés, prêt à offrir.',
    description: 'Coffret prêt à offrir : mug, coussin et porte-clés assortis avec le prénom de votre choix. Emballage cadeau inclus.',
    basePrice: 229, compareAtPrice: 279, options: [], quantityTiers: [],
    personalization: { text: true, image: false, textLabel: 'Prénom à ajouter' }, productionDays: '2 à 3 jours', featured: true,
  },
  {
    slug: 'cadre-prenom-lumineux', name: 'Cadre prénom lumineux LED', categoryId: 'cadeaux-personnalises', kind: 'shop',
    shortDescription: 'Veilleuse prénom imprimée en 3D.',
    description: 'Veilleuse LED avec prénom découpé, idéale pour chambre d’enfant ou cadeau de naissance.',
    basePrice: 169, options: [{ name: 'Lumière', values: [{ label: 'Blanc chaud' }, { label: 'Multicolore (télécommande)', priceDelta: 40 }] }],
    quantityTiers: [], personalization: { text: true, image: false, textLabel: 'Prénom' }, productionDays: '3 à 5 jours', featured: false,
  },
  {
    slug: 'cartes-de-visite', name: 'Cartes de visite', categoryId: 'impression-papier', kind: 'print',
    shortDescription: 'Couché 350 g, recto-verso, pelliculage au choix.',
    description: 'Cartes de visite professionnelles 85×55 mm, papier 350 g. Envoyez votre maquette (PDF, AI) ou demandez une création.',
    basePrice: 1.2, minQty: 100, options: [{ name: 'Finition', values: [{ label: 'Mat' }, { label: 'Brillant' }, { label: 'Soft-touch', priceDelta: 0.5 }] }],
    quantityTiers: [{ min: 250, price: 0.9 }, { min: 500, price: 0.6 }, { min: 1000, price: 0.4 }],
    personalization: { text: false, image: true }, productionDays: '2 à 3 jours', featured: false, tags: ['pro'],
  },
  {
    slug: 'stickers-personnalises', name: 'Stickers personnalisés', categoryId: 'impression-papier', kind: 'print',
    shortDescription: 'Vinyle découpé à la forme, waterproof.',
    description: 'Stickers vinyle résistants à l’eau et aux UV, découpe à la forme de votre logo.',
    basePrice: 3, minQty: 50, options: [{ name: 'Taille', values: [{ label: '5×5 cm' }, { label: '8×8 cm', priceDelta: 1.5 }, { label: '10×10 cm', priceDelta: 2.5 }] }],
    quantityTiers: [{ min: 200, price: 2 }, { min: 500, price: 1.3 }],
    personalization: { text: false, image: true }, productionDays: '2 à 4 jours', featured: true,
  },
  {
    slug: 'roll-up-85x200', name: 'Roll-up 85×200 cm', categoryId: 'impression-papier', kind: 'print',
    shortDescription: 'Structure + impression + sac de transport.',
    description: 'Roll-up publicitaire complet : structure aluminium, bâche imprimée haute définition et sac de transport.',
    basePrice: 450, options: [], quantityTiers: [{ min: 3, price: 399 }],
    personalization: { text: false, image: true }, productionDays: '48h', featured: false,
  },
];

export async function seedDatabase() {
  for (const c of categories) await store.create('categories', c, c.id);
  for (const [i, p] of products.entries()) {
    // createdAt décalé pour un tri « nouveautés » stable
    const at = new Date(Date.now() - i * 3600_000).toISOString();
    await store.create('products', {
      ...p,
      images: [],
      tags: p.tags ?? [],
      minQty: p.minQty ?? 1,
      active: true,
      createdAt: at,
      updatedAt: nowIso(),
    });
  }
}
