/** Catégories proposées pour une imprimerie (ajoutées d'un clic depuis Admin → Catégories) */
export const CATEGORY_PRESETS: { name: string; icon: string; description: string }[] = [
  { name: 'Supports rigides', icon: 'easel', description: 'Forex, Dibond, plexiglas, PVC et akylux : panneaux et plaques imprimés.' },
  { name: 'Supports souples', icon: 'flag', description: 'Bâches, toiles, vinyles et tissus imprimés pour l’intérieur et l’extérieur.' },
  { name: 'Papeterie', icon: 'journal-bookmark', description: 'Papier à en-tête, enveloppes, blocs-notes, carnets et chemises à rabats.' },
  { name: 'Textile', icon: 'person-bounding-box', description: 'T-shirts, polos, sweats, casquettes et tabliers personnalisés.' },
  { name: 'Accessoires & goodies', icon: 'bag-heart', description: 'Mugs, stylos, porte-clés, tote bags et objets publicitaires.' },
  { name: 'Carterie', icon: 'postcard', description: 'Cartes de visite, cartes de vœux, faire-part et invitations.' },
  { name: 'Flyers & dépliants', icon: 'file-earmark-richtext', description: 'Flyers, tracts et dépliants 2 ou 3 volets.' },
  { name: 'Adhésifs & étiquettes', icon: 'tags', description: 'Stickers, étiquettes produits et autocollants découpés à la forme.' },
  { name: 'Impression grand format', icon: 'aspect-ratio', description: 'Affiches, posters, bâches et impressions XXL.' },
  { name: 'Roll-up & PLV', icon: 'easel2', description: 'Roll-up, X-banner, kakémonos, comptoirs et présentoirs.' },
  { name: 'Menus & brochures', icon: 'book', description: 'Menus de restaurant, brochures, catalogues et livrets.' },
];

/** Icônes proposées dans la fenêtre d'une catégorie */
export const CATEGORY_ICON_GROUPS: { title: string; icons: { name: string; label: string }[] }[] = [
  {
    title: 'Impression',
    icons: [
      { name: 'printer', label: 'Impression' },
      { name: 'aspect-ratio', label: 'Grand format' },
      { name: 'file-earmark-richtext', label: 'Flyer' },
      { name: 'newspaper', label: 'Journal' },
      { name: 'book', label: 'Brochure' },
      { name: 'journal-bookmark', label: 'Papeterie' },
      { name: 'postcard', label: 'Carte' },
      { name: 'credit-card-2-front', label: 'Carte de visite' },
      { name: 'envelope-paper', label: 'Enveloppe' },
      { name: 'tags', label: 'Étiquettes' },
      { name: 'sticky', label: 'Sticker' },
      { name: 'image', label: 'Affiche' },
    ],
  },
  {
    title: 'Supports & PLV',
    icons: [
      { name: 'easel', label: 'Support rigide' },
      { name: 'easel2', label: 'Roll-up' },
      { name: 'easel3', label: 'Chevalet' },
      { name: 'flag', label: 'Bâche' },
      { name: 'signpost', label: 'Panneau' },
      { name: 'window', label: 'Vitrine' },
      { name: 'display', label: 'Écran' },
      { name: 'badge-ad', label: 'Publicité' },
      { name: 'megaphone', label: 'Communication' },
      { name: 'shop', label: 'Boutique' },
      { name: 'building', label: 'Entreprise' },
      { name: 'layers', label: 'Matières' },
    ],
  },
  {
    title: 'Objets & textile',
    icons: [
      { name: 'person-bounding-box', label: 'Textile' },
      { name: 'bag-heart', label: 'Goodies' },
      { name: 'gift', label: 'Cadeau' },
      { name: 'cup-hot', label: 'Mug' },
      { name: 'key', label: 'Porte-clés' },
      { name: 'pen', label: 'Stylo' },
      { name: 'box', label: 'Impression 3D' },
      { name: 'box-seam', label: 'Emballage' },
      { name: 'trophy', label: 'Trophée' },
      { name: 'award', label: 'Médaille' },
      { name: 'lightbulb', label: 'Lampe' },
      { name: 'phone', label: 'Coque' },
    ],
  },
  {
    title: 'Événements & divers',
    icons: [
      { name: 'calendar-event', label: 'Événement' },
      { name: 'balloon', label: 'Fête' },
      { name: 'heart', label: 'Mariage' },
      { name: 'cake2', label: 'Anniversaire' },
      { name: 'stars', label: 'Nouveautés' },
      { name: 'magic', label: 'Créatif' },
      { name: 'palette', label: 'Design' },
      { name: 'brush', label: 'Graphisme' },
      { name: 'camera', label: 'Photo' },
      { name: 'briefcase', label: 'Pro' },
      { name: 'qr-code', label: 'QR code' },
      { name: 'tag', label: 'Divers' },
    ],
  },
];

const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Clé de comparaison : « Adhésifs & Étiquettes » ≈ « adhesifs etiquettes » */
export const categoryKey = normalize;

/** Slug calculé comme côté serveur, pour l'aperçu du lien */
export const slugPreview = (s: string) => normalize(s).replace(/ /g, '-');
