export interface StlInfo {
  /** Volume en cm³ (les fichiers STL sont supposés en millimètres) */
  volumeCm3: number;
  size: { x: number; y: number; z: number }; // mm
  triangles: number;
}

/** Analyse un STL (binaire ou ASCII) dans le navigateur : volume et dimensions */
export async function analyzeStl(file: File): Promise<StlInfo> {
  const buffer = await file.arrayBuffer();
  const view = new DataView(buffer);
  const isBinary = buffer.byteLength >= 84 && 84 + view.getUint32(80, true) * 50 === buffer.byteLength;
  const tris: number[][] = isBinary ? readBinary(view) : readAscii(new TextDecoder().decode(buffer));
  if (!tris.length) throw new Error('Fichier STL vide ou illisible');

  let volume = 0;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const t of tris) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = t;
    // volume signé du tétraèdre (origine, a, b, c)
    volume += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
    for (let i = 0; i < 9; i++) {
      const axis = i % 3;
      if (t[i] < min[axis]) min[axis] = t[i];
      if (t[i] > max[axis]) max[axis] = t[i];
    }
  }
  return {
    volumeCm3: Math.abs(volume) / 1000,
    size: { x: max[0] - min[0], y: max[1] - min[1], z: max[2] - min[2] },
    triangles: tris.length,
  };
}

function readBinary(view: DataView): number[][] {
  const count = view.getUint32(80, true);
  const out: number[][] = [];
  for (let i = 0; i < count; i++) {
    const o = 84 + i * 50 + 12; // on saute la normale
    const t: number[] = [];
    for (let k = 0; k < 9; k++) t.push(view.getFloat32(o + k * 4, true));
    out.push(t);
  }
  return out;
}

function readAscii(text: string): number[][] {
  const nums: number[] = [];
  const re = /vertex\s+([-+\d.eE]+)\s+([-+\d.eE]+)\s+([-+\d.eE]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) nums.push(+m[1], +m[2], +m[3]);
  const out: number[][] = [];
  for (let i = 0; i + 9 <= nums.length; i += 9) out.push(nums.slice(i, i + 9));
  return out;
}

export const MATERIALS = {
  PLA: { density: 1.24, pricePerGram: 0.9, label: 'PLA — standard, déco, prototypes' },
  PETG: { density: 1.27, pricePerGram: 1.1, label: 'PETG — résistant, extérieur' },
  ABS: { density: 1.04, pricePerGram: 1.2, label: 'ABS — technique, chaleur' },
  TPU: { density: 1.21, pricePerGram: 1.8, label: 'TPU — flexible' },
  Résine: { density: 1.15, pricePerGram: 2.5, label: 'Résine — très haute précision' },
} as const;

export type Material = keyof typeof MATERIALS;

export const QUALITIES = {
  brouillon: { label: 'Brouillon (0.28 mm)', factor: 0.85 },
  standard: { label: 'Standard (0.20 mm)', factor: 1 },
  fine: { label: 'Fine (0.12 mm)', factor: 1.35 },
} as const;

export type Quality = keyof typeof QUALITIES;

/** Estimation indicative : matière consommée (coque + remplissage) × prix/g × qualité, minimum 30 DH */
export function estimate3dPrice(info: StlInfo, material: Material, infillPct: number, quality: Quality, qty: number) {
  const m = MATERIALS[material];
  const solidRatio = material === 'Résine' ? 1 : Math.min(1, 0.28 + 0.72 * (infillPct / 100));
  const grams = info.volumeCm3 * m.density * solidRatio;
  const unit = Math.max(30, grams * m.pricePerGram * QUALITIES[quality].factor + 15);
  const discount = qty >= 50 ? 0.75 : qty >= 10 ? 0.85 : 1;
  return { grams, unit: Math.round(unit * discount), total: Math.round(unit * discount * qty) };
}
