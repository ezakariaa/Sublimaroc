import { resolve } from 'node:path';

/** Anciens fichiers du mode démo (avant le stockage en base64 dans Firestore) */
export const LOCAL_UPLOAD_DIR = resolve(process.cwd(), 'uploads');

export const ALLOWED_EXTENSIONS = [
  '.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.pdf', '.ai', '.eps', '.psd',
  '.stl', '.obj', '.3mf', '.step', '.stp',
];
