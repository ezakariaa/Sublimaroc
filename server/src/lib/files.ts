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

/* ------------------------------------------------------------------------------------------------
 * Envoi et lecture par morceaux.
 * Hébergée en fonction serverless (Netlify), l'API n'accepte qu'environ 6 Mo par requête et par
 * réponse. Les gros fichiers des clients (STL, PDF…) passent donc en plusieurs requêtes.
 * ---------------------------------------------------------------------------------------------- */

/** Nombre de morceaux Firestore envoyés par requête : 4 × 700 Kio ≈ 2,7 Mio */
export const PART_CHUNKS = 4;
export const PART_BYTES = PART_CHUNKS * CHUNK_BYTES;
/** Au-delà, GET /api/files/{id} refuse et le navigateur lit le fichier morceau par morceau */
export const DIRECT_MAX_BYTES = 4 * 1024 * 1024;

interface UploadSession {
  name: string;
  size: number;
  folder: string;
  createdAt: string;
}

const chunkCount = (size: number) => Math.max(1, Math.ceil(size / CHUNK_BYTES));

/** Ouvre un envoi en plusieurs parties ; renvoie l'identifiant du futur fichier */
export async function startUpload(name: string, size: number, folder: string) {
  const id = newId();
  await store.create('uploadSessions', { name: name.slice(0, 120), size, folder, createdAt: nowIso() }, id);
  return { id, partBytes: PART_BYTES, parts: Math.ceil(size / PART_BYTES) };
}

/** Enregistre la partie n° index (PART_BYTES octets, sauf la dernière). Renvoie une erreur ou null. */
export async function saveUploadPart(id: string, index: number, buffer: Buffer) {
  const session = await store.get<UploadSession>('uploadSessions', id);
  if (!session) return 'Envoi introuvable ou expiré';
  const parts = Math.ceil(session.size / PART_BYTES);
  if (!Number.isInteger(index) || index < 0 || index >= parts) return 'Numéro de partie invalide';
  const expected = index === parts - 1 ? session.size - index * PART_BYTES : PART_BYTES;
  if (buffer.length !== expected) return 'Taille de partie inattendue';
  for (let k = 0; k * CHUNK_BYTES < buffer.length; k++) {
    const n = index * PART_CHUNKS + k;
    const data = buffer.subarray(k * CHUNK_BYTES, (k + 1) * CHUNK_BYTES).toString('base64');
    await store.create('fileChunks', { fileId: id, index: n, data }, `${id}_${n}`);
  }
  return null;
}

/** Termine l'envoi : les métadonnées ne sont créées que si toutes les parties sont arrivées */
export async function finishUpload(id: string): Promise<StoredFile | string> {
  const session = await store.get<UploadSession>('uploadSessions', id);
  if (!session) return 'Envoi introuvable ou expiré';
  const chunks = chunkCount(session.size);
  const present = await Promise.all(Array.from({ length: chunks }, (_, i) => store.get('fileChunks', `${id}_${i}`)));
  if (present.some((p) => !p)) return 'Fichier incomplet : une partie manque';
  const meta: Omit<StoredFile, 'id'> = {
    name: session.name,
    mime: mimeFor(session.name),
    size: session.size,
    folder: session.folder,
    chunks,
    createdAt: nowIso(),
  };
  await store.create('files', meta, id);
  await store.remove('uploadSessions', id);
  return { id, ...meta };
}

/** Métadonnées seules (sans lire le contenu) */
export async function readFileMeta(id: string): Promise<StoredFile | null> {
  if (!/^[A-Za-z0-9_-]{10,40}$/.test(id)) return null;
  const meta = await store.get<StoredFile>('files', id);
  return meta ? { ...meta, id } : null;
}

/** Un morceau du fichier, décodé */
export async function readFileChunk(id: string, index: number): Promise<Buffer | null> {
  const meta = await readFileMeta(id);
  if (!meta || !Number.isInteger(index) || index < 0 || index >= meta.chunks) return null;
  const part = await store.get<{ data: string }>('fileChunks', `${id}_${index}`);
  return part ? Buffer.from(part.data, 'base64') : null;
}
