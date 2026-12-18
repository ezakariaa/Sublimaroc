/**
 * Petit générateur PDF sans dépendance (A4, polices standard Helvetica).
 * Suffisant pour des documents simples : texte accentué, rectangles, lignes, cercles.
 * Les coordonnées sont en points, mesurées depuis le HAUT de la page.
 */

export type RGB = [number, number, number];

const PAGE_W = 595.28;
const PAGE_H = 841.89;

/* Largeurs Helvetica / Helvetica-Bold (AFM), caractères 32 à 126, en millièmes d'em */
const W_REG = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556,
  556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556,
  556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];
const W_BOLD = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556,
  556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611,
  611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
];

/* Caractères Unicode → octet WinAnsi (hors Latin-1, qui correspond directement) */
const WIN_ANSI: Record<string, number> = {
  '€': 0x80, '…': 0x85, '•': 0x95, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '–': 0x96, '—': 0x97,
  'œ': 0x9c, 'Œ': 0x8c, 'Š': 0x8a, 'š': 0x9a, 'Ÿ': 0x9f, '™': 0x99,
};

function normalize(text: string) {
  return text.replace(/[    ]/g, ' ').replace(/[‐‑]/g, '-');
}

/** Largeur d'un texte en points */
export function textWidth(text: string, size: number, bold = false) {
  const table = bold ? W_BOLD : W_REG;
  let w = 0;
  for (const ch of normalize(text)) {
    let code = ch.charCodeAt(0);
    if (code < 32 || code > 126) {
      const base = ch.normalize('NFD')[0];
      code = base && base.charCodeAt(0) <= 126 ? base.charCodeAt(0) : 0x6f; // « o » par défaut
      if (ch === '€') code = 0x4f;
      if (ch === '—' || ch === '…') { w += 1000; continue; }
      if (ch === '«' || ch === '»') { w += 556; continue; }
    }
    w += table[code - 32] ?? 556;
  }
  return (w * size) / 1000;
}

function encode(text: string) {
  let out = '';
  for (const ch of normalize(text)) {
    const code = ch.charCodeAt(0);
    let byte: number;
    if (WIN_ANSI[ch] !== undefined) byte = WIN_ANSI[ch];
    else if (code >= 32 && code <= 255 && !(code >= 127 && code < 160)) byte = code;
    else byte = 0x3f; // « ? »
    const c = String.fromCharCode(byte);
    out += c === '(' || c === ')' || c === '\\' ? '\\' + c : c;
  }
  return out;
}

const n = (v: number) => (Math.round(v * 100) / 100).toString();
const col = (c: RGB) => c.map((v) => n(v / 255)).join(' ');

export interface TextOpts {
  size?: number;
  bold?: boolean;
  color?: RGB;
  align?: 'left' | 'right' | 'center';
}

export class PdfDoc {
  readonly width = PAGE_W;
  readonly height = PAGE_H;
  private pages: string[][] = [[]];

  private target: number | null = null;

  private get ops() {
    return this.pages[this.target ?? this.pages.length - 1];
  }

  addPage() {
    this.pages.push([]);
  }

  get pageCount() {
    return this.pages.length;
  }

  /** Écrit sur une page déjà créée (ex. pied de page numéroté) */
  onPage(index: number, draw: () => void) {
    this.target = index;
    try {
      draw();
    } finally {
      this.target = null;
    }
  }

  text(x: number, y: number, str: string, o: TextOpts = {}) {
    const size = o.size ?? 10;
    const w = textWidth(str, size, o.bold);
    const left = o.align === 'right' ? x - w : o.align === 'center' ? x - w / 2 : x;
    this.ops.push(
      `BT ${col(o.color ?? [27, 31, 59])} rg /${o.bold ? 'F2' : 'F1'} ${n(size)} Tf ${n(left)} ${n(PAGE_H - y)} Td (${encode(str)}) Tj ET`,
    );
    return w;
  }

  /** Coupe un texte en lignes d'au plus maxWidth points */
  wrap(str: string, maxWidth: number, size: number, bold = false) {
    const lines: string[] = [];
    for (const para of str.split('\n')) {
      let line = '';
      for (const word of para.split(/\s+/).filter(Boolean)) {
        const test = line ? `${line} ${word}` : word;
        if (textWidth(test, size, bold) <= maxWidth || !line) line = test;
        else {
          lines.push(line);
          line = word;
        }
      }
      lines.push(line);
    }
    return lines;
  }

  rect(x: number, y: number, w: number, h: number, o: { fill?: RGB; stroke?: RGB; lineWidth?: number; radius?: number } = {}) {
    const top = PAGE_H - y;
    const r = Math.min(o.radius ?? 0, w / 2, h / 2);
    let path: string;
    if (r > 0) {
      const k = r * 0.5523;
      const x2 = x + w;
      const y2 = top - h;
      path =
        `${n(x + r)} ${n(top)} m ${n(x2 - r)} ${n(top)} l ` +
        `${n(x2 - r + k)} ${n(top)} ${n(x2)} ${n(top - r + k)} ${n(x2)} ${n(top - r)} c ` +
        `${n(x2)} ${n(y2 + r)} l ${n(x2)} ${n(y2 + r - k)} ${n(x2 - r + k)} ${n(y2)} ${n(x2 - r)} ${n(y2)} c ` +
        `${n(x + r)} ${n(y2)} l ${n(x + r - k)} ${n(y2)} ${n(x)} ${n(y2 + r - k)} ${n(x)} ${n(y2 + r)} c ` +
        `${n(x)} ${n(top - r)} l ${n(x)} ${n(top - r + k)} ${n(x + r - k)} ${n(top)} ${n(x + r)} ${n(top)} c h`;
    } else {
      path = `${n(x)} ${n(top - h)} ${n(w)} ${n(h)} re`;
    }
    this.paint(path, o);
  }

  circle(cx: number, cy: number, r: number, o: { fill?: RGB; stroke?: RGB; lineWidth?: number } = {}) {
    const y = PAGE_H - cy;
    const k = r * 0.5523;
    const path =
      `${n(cx + r)} ${n(y)} m ` +
      `${n(cx + r)} ${n(y + k)} ${n(cx + k)} ${n(y + r)} ${n(cx)} ${n(y + r)} c ` +
      `${n(cx - k)} ${n(y + r)} ${n(cx - r)} ${n(y + k)} ${n(cx - r)} ${n(y)} c ` +
      `${n(cx - r)} ${n(y - k)} ${n(cx - k)} ${n(y - r)} ${n(cx)} ${n(y - r)} c ` +
      `${n(cx + k)} ${n(y - r)} ${n(cx + r)} ${n(y - k)} ${n(cx + r)} ${n(y)} c h`;
    this.paint(path, o);
  }

  line(x1: number, y1: number, x2: number, y2: number, color: RGB = [226, 232, 240], width = 0.8, dash?: number[]) {
    this.ops.push(
      `q ${col(color)} RG ${n(width)} w ${dash ? `[${dash.join(' ')}] 0 d ` : ''}${n(x1)} ${n(PAGE_H - y1)} m ${n(x2)} ${n(PAGE_H - y2)} l S Q`,
    );
  }

  private paint(path: string, o: { fill?: RGB; stroke?: RGB; lineWidth?: number }) {
    const parts = ['q'];
    if (o.fill) parts.push(`${col(o.fill)} rg`);
    if (o.stroke) parts.push(`${col(o.stroke)} RG ${n(o.lineWidth ?? 0.8)} w`);
    parts.push(path, o.fill && o.stroke ? 'B' : o.fill ? 'f' : 'S', 'Q');
    this.ops.push(parts.join(' '));
  }

  /** Construit le fichier PDF */
  toBlob(title = 'Document') {
    const objects: string[] = [];
    const add = (body: string) => {
      objects.push(body);
      return objects.length;
    };
    const catalog = add('');
    const pagesId = add('');
    const fontReg = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    const fontBold = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    const kids: number[] = [];
    for (const ops of this.pages) {
      const stream = ops.join('\n');
      const content = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
      kids.push(
        add(
          `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${n(PAGE_W)} ${n(PAGE_H)}] ` +
            `/Resources << /Font << /F1 ${fontReg} 0 R /F2 ${fontBold} 0 R >> >> /Contents ${content} 0 R >>`,
        ),
      );
    }
    objects[catalog - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
    objects[pagesId - 1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`;
    const info = add(`<< /Title (${encode(title)}) /Producer (SubliMaroc) >>`);

    let out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n';
    const offsets: number[] = [];
    objects.forEach((body, i) => {
      offsets.push(out.length);
      out += `${i + 1} 0 obj\n${body}\nendobj\n`;
    });
    const xref = out.length;
    out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    for (const off of offsets) out += `${String(off).padStart(10, '0')} 00000 n \n`;
    out += `trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF`;

    const bytes = new Uint8Array(out.length);
    for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff;
    return new Blob([bytes], { type: 'application/pdf' });
  }
}
