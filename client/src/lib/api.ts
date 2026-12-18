import { compressImage } from './imageCompress';

const BASE = import.meta.env.VITE_API_URL ?? '';

type TokenProvider = () => Promise<string | null>;
type UploadResult = { url: string; name: string; size: number };

/** Au-delà, un fichier est envoyé en plusieurs parties */
const DIRECT_UPLOAD_MAX = 3 * 1024 * 1024;
/** Au-delà, l'API refuse de renvoyer le fichier d'un bloc : on le lit morceau par morceau */
const DIRECT_DOWNLOAD_MAX = 4 * 1024 * 1024;
let tokenProvider: TokenProvider = async () => null;

/** Branché par AuthContext pour joindre le jeton Firebase à chaque requête */
export function setTokenProvider(fn: TokenProvider) {
  tokenProvider = fn;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: Record<string, string[]>,
  ) {
    super(message);
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  const token = await tokenProvider();
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload: BodyInit | undefined;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(`${BASE}/api${path}`, { method, headers, body: payload });
  const data = res.headers.get('content-type')?.includes('json') ? await res.json() : null;
  if (!res.ok) {
    const details = data?.details as Record<string, string[]> | undefined;
    const first = details ? Object.values(details).flat()[0] : undefined;
    throw new ApiError(res.status, first ?? data?.error ?? `Erreur ${res.status}`, details);
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body),
  del: <T>(path: string) => request<T>('DELETE', path),
  /**
   * Envoie un fichier, enregistré en base64 dans Firestore. Les images du site (produits, catégories)
   * sont d'abord réduites ; les fichiers des clients sont envoyés tels quels pour garder la qualité d'impression.
   */
  upload: async (file: File, folder: 'customizations' | 'quotes' | 'products' | 'categories' | 'suppliers' | 'banners' = 'customizations') => {
    const blob: File = ['products', 'categories', 'suppliers', 'banners'].includes(folder) ? await compressImage(file) : file;
    if (blob.size <= DIRECT_UPLOAD_MAX) {
      const fd = new FormData();
      fd.append('file', blob);
      return request<UploadResult>('POST', `/uploads?folder=${folder}`, fd);
    }
    // Gros fichier : envoyé en plusieurs parties (l'API en ligne limite chaque requête à ~6 Mo)
    const { id, partBytes, parts } = await request<{ id: string; partBytes: number; parts: number }>(
      'POST',
      '/uploads/start',
      { name: blob.name, size: blob.size, folder },
    );
    for (let i = 0; i < parts; i++) {
      const fd = new FormData();
      fd.append('file', blob.slice(i * partBytes, (i + 1) * partBytes), `${blob.name}.part${i}`);
      await request('POST', `/uploads/${id}/part?index=${i}`, fd);
    }
    return request<UploadResult>('POST', `/uploads/${id}/finish`);
  },
};

/** Les URLs locales (/uploads/...) doivent pointer vers l'API si elle est sur un autre domaine */
export function fileUrl(url?: string) {
  if (!url) return undefined;
  return url.startsWith('/') ? `${BASE}${url}` : url;
}

/**
 * Ouvre un fichier enregistré (/api/files/{id}). Un petit fichier s'ouvre dans un nouvel onglet ;
 * un gros fichier est lu morceau par morceau puis téléchargé.
 * À appeler directement dans un clic (l'onglet est ouvert avant toute attente).
 */
export async function openStoredFile(url: string) {
  const id = /^\/api\/files\/([A-Za-z0-9_-]+)$/.exec(url)?.[1];
  if (!id) {
    window.open(fileUrl(url), '_blank', 'noopener');
    return;
  }
  const tab = window.open('', '_blank');
  try {
    const info = await api.get<{ name: string; mime: string; size: number; chunks: number }>(`/files/${id}/info`);
    if (info.size <= DIRECT_DOWNLOAD_MAX) {
      const target = new URL(fileUrl(url)!, window.location.href).href;
      if (tab) tab.location.href = target;
      else window.location.href = target;
      return;
    }
    tab?.close();
    const parts: Blob[] = [];
    for (let i = 0; i < info.chunks; i++) {
      const res = await fetch(`${BASE}/api/files/${id}/chunk/${i}`);
      if (!res.ok) throw new Error(`Erreur ${res.status}`);
      parts.push(await res.blob());
    }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob(parts, { type: info.mime }));
    link.download = info.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  } catch (err) {
    tab?.close();
    window.alert(`Impossible d’ouvrir le fichier : ${err instanceof Error ? err.message : err}`);
  }
}
