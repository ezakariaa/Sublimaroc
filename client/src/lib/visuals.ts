/** Visuels de remplacement quand un produit / une catégorie n'a pas encore de photo */
const PALETTES = [
  'linear-gradient(135deg,#00aeef,#2563eb)',
  'linear-gradient(135deg,#e5197e,#9333ea)',
  'linear-gradient(135deg,#ffc400,#f97316)',
  'linear-gradient(135deg,#10b981,#0e7490)',
  'linear-gradient(135deg,#1b1f3b,#4b5191)',
  'linear-gradient(135deg,#f43f5e,#e5197e)',
];

const ICONS: Record<string, string> = {
  'impression-3d': 'box',
  sublimation: 'cup-hot',
  'impression-demande': 'person-bounding-box',
  'cadeaux-personnalises': 'gift',
  'impression-papier': 'printer',
};

function hash(s: string) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

export function gradientFor(key: string) {
  return PALETTES[hash(key) % PALETTES.length];
}

export function iconFor(categoryId: string, fallback = 'stars') {
  return ICONS[categoryId] ?? fallback;
}
