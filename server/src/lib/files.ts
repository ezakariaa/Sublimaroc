import { randomBytes } from 'node:crypto';
import { extname } from 'node:path';
import { store } from './store.js';
import { nowIso } from './slug.js';

/**
 * Fichiers enregistrés en base64 dans Firestore (pas de Firebase Storage).
 *
 * - `files/{id}`          : métadonnées (nom, type, taille, nombre de morceaux)
 * - `fileChunks/{id}_{n}` : contenu en base64, découpé en morceaux
 *
 * Un document Firestore est limité à 1 Mio : chaque morceau contient au plus 700 Kio de données
 * (≈ 933 Kio une fois en base64). Une image du site tient en un seul morceau.
 */
export const CHUNK_BYTES = 700 * 1024;

export interface StoredFile {
  id: string;
  name: string;
  mime: string;
  size: number;
  folder: string;
  chunks: number;
  createdAt: string;
}

const MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.pdf': 'application/pdf',
  '.stl': 'model/stl',
  '.obj': 'model/obj',
  '.3mf': 'model/3mf',
};

/** Type MIME déduit de l'extension (on ne fait pas confiance au type envoyé par le navigateur) */
export const mimeFor = (name: string) => MIME_BY_EXT[extname(name).toLowerCase()] ?? 'application/octet-stream';

/** Identifiant aléatoire non devinable : il sert aussi d'autorisation de lecture */
const newId = () => randomBytes(15).toString('base64url');

export async function saveFile(buffer: Buffer, originalName: string, folder: string): Promise<StoredFile> {
  const id = newId();
  const chunks = Math.max(1, Math.ceil(buffer.length / CHUNK_BYTES));
  // Les morceaux d'abord : les métadonnées n'existent que si le fichier est complet
  for (let i = 0; i < chunks; i++) {
    const data = buffer.subarray(i * CHUNK_BYTES, (i + 1) * CHUNK_BYTES).toString('base64');
    await store.create('fileChunks', { fileId: id, index: i, data }, `${id}_${i}`);
  }
  const meta: Omit<StoredFile, 'id'> = {
    name: originalName.slice(0, 120),
    mime: mimeFor(originalName),
    size: buffer.length,
    folder,
    chunks,
    createdAt: nowIso(),
  };
  await store.create('files', meta, id);
  return { id, ...meta };
}

// Petit cache mémoire : une image déjà servie ne relit pas Firestore
const CACHE_MAX_BYTES = 64 * 1024 * 1024;
const cache = new Map<string, { meta: StoredFile; body: Buffer }>();
let cacheBytes = 0;

function remember(id: string, entry: { meta: StoredFile; body: Buffer }) {
  if (entry.body.length > CACHE_MAX_BYTES / 4) return;
  cache.set(id, entry);
  cacheBytes += entry.body.length;
  for (const [key, value] of cache) {
    if (cacheBytes <= CACHE_MAX_BYTES) break;
    cache.delete(key);
    cacheBytes -= value.body.length;
  }
}

export async function readFile(id: string): Promise<{ meta: StoredFile; body: Buffer } | null> {
  if (!/^[A-Za-z0-9_-]{10,40}$/.test(id)) return null;
  const hit = cache.get(id);
  if (hit) {
    // Remis en fin de file (le plus récemment utilisé)
    cache.delete(id);
    cache.set(id, hit);
    return hit;
  }
  const meta = await store.get<StoredFile>('files', id);
  if (!meta) return null;
  const parts = await Promise.all(Array.from({ length: meta.chunks }, (_, i) => store.get<{ data: string }>('fileChunks', `${id}_${i}`)));
  if (parts.some((p) => !p)) return null;
  const entry = { meta: { ...meta, id }, body: Buffer.concat(parts.map((p) => Buffer.from(p!.data, 'base64'))) };
  remember(id, entry);
  return entry;
}

export async function deleteFile(id: string) {
  const meta = await store.get<StoredFile>('files', id);
  if (!meta) return;
  await store.remove('files', id);
  await Promise.all(Array.from({ length: meta.chunks }, (_, i) => store.remove('fileChunks', `${id}_${i}`)));
  const hit = cache.get(id);
  if (hit) {
    cache.delete(id);
    cacheBytes -= hit.body.length;
  }
}

/** URL publique d'un fichier enregistré */
export const fileUrlFor = (id: string) => `/api/files/${id}`;

/** Identifiant contenu dans une URL /api/files/{id}, sinon null */
export const fileIdFromUrl = (url: string) => /^\/api\/files\/([A-Za-z0-9_-]+)$/.exec(url)?.[1] ?? null;
