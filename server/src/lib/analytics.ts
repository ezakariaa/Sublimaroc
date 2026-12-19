import { FieldValue } from 'firebase-admin/firestore';
import { adminDb, firebaseEnabled } from './firebase.js';
import { store } from './store.js';

/**
 * Statistiques de fréquentation, agrégées par jour : un document `analyticsDays/AAAA-MM-JJ`
 * avec des compteurs (visites, visiteurs, pays, pages…). Aucune adresse IP ni donnée personnelle.
 */
export const ANALYTICS_COL = 'analyticsDays';

export interface AnalyticsDay {
  id: string;
  views?: number;
  visitors?: number;
  sessions?: number;
  carts?: number;
  countries?: Record<string, number>;
  cities?: Record<string, number>;
  pages?: Record<string, number>;
  sources?: Record<string, number>;
  campaigns?: Record<string, number>;
  devices?: Record<string, number>;
  productViews?: Record<string, number>;
  productCarts?: Record<string, number>;
}

/** Clé de map sûre pour Firestore (pas de point, pas de clé vide, longueur bornée) */
export const encodeKey = (k: string) => encodeURIComponent(k.slice(0, 120) || '—').replace(/\./g, '%2E');
export const decodeKey = (k: string) => {
  try {
    return decodeURIComponent(k);
  } catch {
    return k;
  }
};

type Bumps = { counters: Partial<Record<'views' | 'visitors' | 'sessions' | 'carts', number>>; maps: Partial<Record<string, string[]>> };

export async function bumpDay(day: string, { counters, maps }: Bumps) {
  if (firebaseEnabled) {
    const data: Record<string, unknown> = {};
    for (const [k, n] of Object.entries(counters)) if (n) data[k] = FieldValue.increment(n);
    for (const [map, keys] of Object.entries(maps)) {
      if (!keys?.length) continue;
      const inner: Record<string, unknown> = {};
      for (const key of keys) inner[encodeKey(key)] = FieldValue.increment(1);
      data[map] = inner;
    }
    await adminDb().collection(ANALYTICS_COL).doc(day).set(data, { merge: true });
    return;
  }
  // Mode démo : lecture puis écriture (pas de concurrence en local)
  const doc = ((await store.get<AnalyticsDay>(ANALYTICS_COL, day)) ?? { id: day }) as unknown as Record<string, unknown>;
  for (const [k, n] of Object.entries(counters)) if (n) doc[k] = ((doc[k] as number) ?? 0) + n;
  for (const [map, keys] of Object.entries(maps)) {
    const m = ((doc[map] as Record<string, number>) ??= {});
    for (const key of keys ?? []) m[encodeKey(key)] = (m[encodeKey(key)] ?? 0) + 1;
  }
  const { id: _id, ...rest } = doc;
  if (await store.get(ANALYTICS_COL, day)) await store.update(ANALYTICS_COL, day, rest);
  else await store.create(ANALYTICS_COL, rest, day);
}
