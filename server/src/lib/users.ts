import { store } from './store.js';
import { nowIso } from './slug.js';
import type { UserProfile, UserRole } from '../types.js';

export const USERS = 'users';

/** Identifiant du document `users` : l'e-mail en minuscules */
export const userDocId = (email: string) => email.trim().toLowerCase();

// Petit cache pour ne pas relire Firestore à chaque requête.
// Un rôle modifié dans la console Firestore est pris en compte en 30 s maximum.
const ROLE_TTL_MS = 30_000;
const roleCache = new Map<string, { role: UserRole; at: number }>();

export async function getRole(email: string): Promise<UserRole> {
  const id = userDocId(email);
  const cached = roleCache.get(id);
  if (cached && Date.now() - cached.at < ROLE_TTL_MS) return cached.role;
  const doc = await store.get<UserProfile>(USERS, id);
  const role: UserRole = doc?.role === 'admin' ? 'admin' : 'user';
  roleCache.set(id, { role, at: Date.now() });
  return role;
}

export function invalidateRole(email: string) {
  roleCache.delete(userDocId(email));
}

interface UpsertInput {
  uid: string;
  email: string;
  displayName?: string;
  photoURL?: string;
  provider?: string;
  phone?: string;
}

/** Crée le document utilisateur (rôle « user ») ou met à jour ses informations. Le rôle existant est conservé. */
export async function upsertUser(input: UpsertInput): Promise<UserProfile> {
  const id = userDocId(input.email);
  const now = nowIso();
  const existing = await store.get<UserProfile>(USERS, id);
  if (existing) {
    const patch = {
      uid: input.uid,
      displayName: input.displayName || existing.displayName,
      photoURL: input.photoURL || existing.photoURL,
      provider: input.provider || existing.provider,
      phone: input.phone || existing.phone,
      lastSeenAt: now,
      updatedAt: now,
    };
    await store.update(USERS, id, patch);
    return { ...existing, ...patch };
  }
  const profile: Omit<UserProfile, 'id'> = {
    email: id,
    uid: input.uid,
    displayName: input.displayName,
    photoURL: input.photoURL,
    provider: input.provider,
    phone: input.phone,
    role: 'user',
    createdAt: now,
    updatedAt: now,
    lastSeenAt: now,
  };
  return store.create(USERS, profile, id);
}

export async function setRole(email: string, role: UserRole) {
  await store.update(USERS, userDocId(email), { role, updatedAt: nowIso() });
  invalidateRole(email);
}
