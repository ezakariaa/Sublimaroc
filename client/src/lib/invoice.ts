import { PdfDoc, textWidth, type RGB } from './pdf';
import { ORDER_STATUS } from './format';
import type { Order } from './types';
import { paymentName } from './payment';

/**
 * Coordonnées de l'entreprise imprimées sur les factures.
 * ICE, RC, IF, patente : à compléter (obligatoires sur une facture au Maroc).
 */
export const COMPANY = {
  name: 'SubliMaroc',
  activity: "Atelier d'impression personnalisée",
  address: 'Khouribga, Maroc',
  email: 'contact@sublimaroc.ma',
  website: 'sublimaroc-927c4.web.app',
  ice: '',
  rc: '',
  if: '',
  patente: '',
};

const C = {
  ink: [27, 31, 59] as RGB,
  muted: [100, 116, 139] as RGB,
  faint: [148, 163, 184] as RGB,
  line: [226, 232, 240] as RGB,
  soft: [248, 250, 252] as RGB,
  magenta: [229, 25, 126] as RGB,
  magentaSoft: [253, 232, 242] as RGB,
  cyan: [0, 174, 239] as RGB,
  yellow: [255, 212, 0] as RGB,
  green: [21, 128, 61] as RGB,
  greenSoft: [220, 252, 231] as RGB,
  white: [255, 255, 255] as RGB,
};

const money = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dh = (v: number) => `${money.format(v)} DH`;
const date = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });

function formatPhone(raw: string) {
  const d = raw.replace(/\D/g, '');
  if (d.startsWith('212') && d.length === 12) return `+212 ${d.slice(3, 6)} ${d.slice(6, 9)} ${d.slice(9)}`;
  if (d.startsWith('0') && d.length === 10) return `${d.slice(0, 4)} ${d.slice(4, 6)} ${d.slice(6, 8)} ${d.slice(8)}`;
  return raw;
}

export function invoiceFileName(order: Order) {
  return `Facture-${order.number}.pdf`;
}

/** Construit la facture PDF d'une commande */
export function buildInvoicePdf(order: Order, shopPhone: string): Blob {
  const doc = new PdfDoc();
  const M = 42; // marge
  const W = doc.width - M * 2;
  const right = doc.width - M;
  const paid = order.status === 'delivered';
  const cancelled = order.status === 'cancelled';

  /* ---------- Bandeau ---------- */
  doc.rect(0, 0, doc.width, 6, { fill: C.magenta });
  doc.rect(0, 6, doc.width * 0.34, 3, { fill: C.cyan });
  doc.rect(doc.width * 0.34, 6, doc.width * 0.33, 3, { fill: C.magenta });
  doc.rect(doc.width * 0.67, 6, doc.width * 0.33, 3, { fill: C.yellow });

  // Logo : trois gouttes + nom
  let y = 52;
  doc.circle(M + 5, y - 6, 5, { fill: C.cyan });
  doc.circle(M + 18, y - 6, 5, { fill: C.magenta });
  doc.circle(M + 31, y - 6, 5, { fill: C.yellow });
  const subli = doc.text(M + 44, y, 'Subli', { size: 22, bold: true, color: C.ink });
  doc.text(M + 44 + subli, y, 'Maroc', { size: 22, bold: true, color: C.magenta });
  doc.text(M, y + 18, COMPANY.activity, { size: 9, color: C.muted });
  doc.text(M, y + 31, COMPANY.address, { size: 9, color: C.muted });
  doc.text(M, y + 44, `${formatPhone(shopPhone)}  ·  ${COMPANY.email}`, { size: 9, color: C.muted });

  // Titre
  doc.text(right, y, cancelled ? 'FACTURE ANNULÉE' : 'FACTURE', { size: 24, bold: true, color: cancelled ? C.muted : C.ink, align: 'right' });
  doc.text(right, y + 20, `N° ${order.number}`, { size: 11, bold: true, color: C.magenta, align: 'right' });
  doc.text(right, y + 35, `Date : ${date(order.createdAt)}`, { size: 9, color: C.muted, align: 'right' });

  // Pastille de paiement
  const payLabel = cancelled
    ? 'Commande annulée'
    : paid
      ? 'Payée'
      : order.paymentMethod === 'cod'
        ? 'À payer à la livraison'
        : order.paymentMethod === 'transfer'
          ? 'En attente de virement'
          : 'En attente de paiement';
  const pw = textWidth(payLabel, 8.5, true) + 20;
  doc.rect(right - pw, y + 43, pw, 17, {
    fill: paid ? C.greenSoft : cancelled ? C.soft : C.magentaSoft,
    radius: 8.5,
  });
  doc.text(right - pw / 2, y + 55, payLabel, { size: 8.5, bold: true, color: paid ? C.green : cancelled ? C.muted : C.magenta, align: 'center' });

  /* ---------- Client / livraison ---------- */
  y = 132;
  const boxW = (W - 14) / 2;
  const boxH = 104;
  doc.rect(M, y, boxW, boxH, { fill: C.soft, radius: 8 });
  doc.rect(M + boxW + 14, y, boxW, boxH, { fill: C.soft, radius: 8 });

  doc.text(M + 14, y + 20, 'FACTURÉ À', { size: 7.5, bold: true, color: C.magenta });
  doc.text(M + 14, y + 37, order.customer.name, { size: 11, bold: true });
  const cust = [formatPhone(order.customer.phone), order.customer.email, order.customer.address, order.customer.city].filter(Boolean) as string[];
  let cy = y + 52;
  for (const l of cust) {
    for (const part of doc.wrap(l, boxW - 28, 9).slice(0, 2)) {
      if (cy > y + boxH - 6) break;
      doc.text(M + 14, cy, part, { size: 9, color: C.muted });
      cy += 12;
    }
  }

  const bx = M + boxW + 28;
  doc.text(bx, y + 20, 'LIVRAISON & PAIEMENT', { size: 7.5, bold: true, color: C.magenta });
  const rows: [string, string][] = [
    ['Mode de paiement', order.payment?.name ?? (order.paymentMethod === 'cod' ? 'À la livraison' : 'Virement bancaire')],
    ['Livraison', order.customer.city],
    ...(order.carrier
      ? ([['Transporteur', `${order.carrier.name}${order.carrier.delay ? ` (${order.carrier.delay})` : ''}`]] as [string, string][])
      : []),
    ['Statut', ORDER_STATUS[order.status].label],
  ];
  rows.forEach(([k, v], i) => {
    doc.text(bx, y + 40 + i * 16, k, { size: 9, color: C.muted });
    doc.text(M + W - 14, y + 40 + i * 16, v, { size: 9, bold: true, align: 'right' });
  });

  /* ---------- Tableau des articles ---------- */
  y = 258;
  const colQty = M + W * 0.6;
  const colUnit = M + W * 0.79;
  const header = (top: number) => {
    doc.rect(M, top, W, 26, { fill: C.ink, radius: 6 });
    doc.text(M + 12, top + 17, 'DÉSIGNATION', { size: 8, bold: true, color: C.white });
    doc.text(colQty, top + 17, 'QTÉ', { size: 8, bold: true, color: C.white, align: 'center' });
    doc.text(colUnit, top + 17, 'PRIX UNIT.', { size: 8, bold: true, color: C.white, align: 'right' });
    doc.text(right - 12, top + 17, 'TOTAL', { size: 8, bold: true, color: C.white, align: 'right' });
    return top + 26;
  };
  y = header(y);

  const nameW = W * 0.6 - 40;
  order.items.forEach((item, idx) => {
    const name = doc.wrap(item.name, nameW, 10, true);
    const details: string[] = [];
    const opts = Object.entries(item.options).map(([k, v]) => `${k} : ${v}`).join('  ·  ');
    if (opts) details.push(...doc.wrap(opts, nameW, 8));
    if (item.customText) details.push(...doc.wrap(`Texte : « ${item.customText} »`, nameW, 8));
    if (item.customImageUrl) details.push('Visuel fourni par le client');
    const h = 14 + name.length * 13 + details.length * 11;

    if (y + h > doc.height - 70) {
      doc.addPage();
      y = header(50);
    }
    if (idx % 2 === 1) doc.rect(M, y, W, h, { fill: C.soft });
    let ty = y + 18;
    name.forEach((l) => {
      doc.text(M + 12, ty, l, { size: 10, bold: true });
      ty += 13;
    });
    details.forEach((l) => {
      doc.text(M + 12, ty - 1, l, { size: 8, color: C.muted });
      ty += 11;
    });
    doc.text(colQty, y + 18, String(item.qty), { size: 10, align: 'center' });
    doc.text(colUnit, y + 18, dh(item.unitPrice), { size: 10, color: C.muted, align: 'right' });
    doc.text(right - 12, y + 18, dh(item.lineTotal), { size: 10, bold: true, align: 'right' });
    y += h;
    doc.line(M, y, right, y, C.line);
  });

  /* ---------- Conditions (à gauche des totaux) ---------- */
  const noteW = W * 0.45;
  const note = cancelled
    ? 'Cette commande a été annulée : aucun montant n’est dû.'
    : paid
      ? 'Montant réglé. Merci pour votre confiance !'
      : order.paymentMethod === 'cod'
        ? 'Paiement en espèces au livreur, à la réception de votre colis.'
        : `${paymentName(order)} : merci d’indiquer le numéro de facture dans le libellé du paiement.`;
  const cond: { text: string; size: number; color: RGB; bold?: boolean }[] = doc
    .wrap(note, noteW, 9)
    .map((text) => ({ text, size: 9, color: C.muted }));
  // Instructions du mode de paiement (RIB, compte…) tant que la commande n'est pas réglée
  if (!cancelled && !paid && order.payment?.instructions) {
    const instr = order.payment.instructions
      .split(/\r?\n/)
      .flatMap((line) => (line.trim() ? doc.wrap(line.trim(), noteW, 8.5) : []))
      .slice(0, 10);
    instr.forEach((text) => cond.push({ text, size: 8.5, color: C.ink, bold: /^(rib|iban|banque|titulaire|compte)\b/i.test(text) }));
  }
  if (order.note) {
    doc
      .wrap(`Note : ${order.note}`, noteW, 8.5)
      .slice(0, 3)
      .forEach((text) => cond.push({ text, size: 8.5, color: C.faint }));
  }
  const condH = 15 + cond.length * 12;

  /* ---------- Totaux ---------- */
  if (y + Math.max(150, 40 + condH) > doc.height - 70) {
    doc.addPage();
    y = 50;
  }
  y += 18;
  const tx = M + W * 0.55;
  const totals: [string, string][] = [
    ['Sous-total', dh(order.subtotal)],
    ['Livraison', order.shipping ? dh(order.shipping) : 'Offerte'],
  ];
  totals.forEach(([k, v]) => {
    doc.text(tx, y, k, { size: 10, color: C.muted });
    doc.text(right - 12, y, v, { size: 10, bold: true, align: 'right' });
    y += 18;
  });
  doc.rect(tx - 12, y - 6, right - tx + 12, 34, { fill: C.magenta, radius: 8 });
  doc.text(tx, y + 15, paid ? 'TOTAL PAYÉ' : 'TOTAL À PAYER', { size: 10, bold: true, color: C.white });
  doc.text(right - 12, y + 16, dh(order.total), { size: 14, bold: true, color: C.white, align: 'right' });

  // Conditions de paiement, à gauche des totaux
  const noteY = y - 30;
  doc.text(M, noteY, 'CONDITIONS', { size: 7.5, bold: true, color: C.magenta });
  cond.forEach((l, i) => doc.text(M, noteY + 15 + i * 12, l.text, { size: l.size, color: l.color, bold: l.bold }));

  /* ---------- Pied de page (toutes les pages) ---------- */
  const legal = [
    COMPANY.ice && `ICE ${COMPANY.ice}`,
    COMPANY.rc && `RC ${COMPANY.rc}`,
    COMPANY.if && `IF ${COMPANY.if}`,
    COMPANY.patente && `Patente ${COMPANY.patente}`,
  ].filter(Boolean).join('  ·  ');
  const total = doc.pageCount;
  for (let p = 0; p < total; p++) {
    doc.onPage(p, () => {
      const fy = doc.height - 46;
      doc.line(M, fy, right, fy, C.line);
      doc.text(M, fy + 16, `${COMPANY.name} — ${COMPANY.activity} — ${COMPANY.address}`, { size: 7.5, color: C.faint });
      if (legal) doc.text(M, fy + 27, legal, { size: 7.5, color: C.faint });
      doc.text(right, fy + 16, COMPANY.website, { size: 7.5, color: C.faint, align: 'right' });
      if (total > 1) doc.text(right, fy + 27, `Page ${p + 1} / ${total}`, { size: 7.5, color: C.faint, align: 'right' });
    });
  }

  return doc.toBlob(`Facture ${order.number}`);
}
