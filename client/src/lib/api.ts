import { compressImage } from './imageCompress';

const BASE = import.meta.env.VITE_API_URL ?? '';

type TokenProvider = () => Promise<string | null>;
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
  upload: async (file: File, folder: 'customizations' | 'quotes' | 'products' | 'categories' = 'customizations') => {
    const fd = new FormData();
    fd.append('file', folder === 'products' || folder === 'categories' ? await compressImage(file) : file);
    return request<{ url: string; name: string; size: number }>('POST', `/uploads?folder=${folder}`, fd);
  },
};

/** Les URLs locales (/uploads/...) doivent pointer vers l'API si elle est sur un autre domaine */
export function fileUrl(url?: string) {
  if (!url) return undefined;
  return url.startsWith('/') ? `${BASE}${url}` : url;
}
