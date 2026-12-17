/**
 * Réduit une image dans le navigateur avant l'envoi, pour qu'elle tienne dans un document Firestore
 * (stockage en base64, sans Firebase Storage).
 */
const TARGET_BYTES = 600 * 1024;
const MAX_SIDE = 1600;

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Image illisible : ${file.name}`));
    };
    img.src = url;
  });
}

const toBlob = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

/** Renvoie une image WebP de 1600 px maximum et d'environ 600 Ko au plus. Les GIF sont laissés tels quels. */
export async function compressImage(file: File): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif' || file.type === 'image/svg+xml') return file;
  const img = await loadImage(file);
  let side = MAX_SIDE;
  let best: Blob | null = null;
  // On baisse d'abord la qualité, puis la taille, jusqu'à passer sous la cible
  for (let attempt = 0; attempt < 4; attempt++) {
    const scale = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.85, 0.75, 0.62]) {
      const blob = (await toBlob(canvas, 'image/webp', quality)) ?? (await toBlob(canvas, 'image/jpeg', quality));
      if (!blob) continue;
      best = blob;
      if (blob.size <= TARGET_BYTES) break;
    }
    if (best && best.size <= TARGET_BYTES) break;
    side = Math.round(side * 0.75);
  }
  if (!best) return file;
  // Si l'original est déjà plus léger (petite image), on le garde
  if (file.size <= best.size && file.size <= TARGET_BYTES) return file;
  const ext = best.type === 'image/webp' ? 'webp' : 'jpg';
  const base = file.name.replace(/\.[^.]+$/, '') || 'image';
  return new File([best], `${base}.${ext}`, { type: best.type });
}
