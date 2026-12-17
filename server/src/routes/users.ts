import { Router } from 'express';
import { z } from 'zod';
import { store } from '../lib/store.js';
import { nowIso } from '../lib/slug.js';
import { setRole, upsertUser, userDocId, USERS } from '../lib/users.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import type { UserProfile } from '../types.js';

export const usersRouter = Router();

const phoneSchema = z
  .string()
  .transform((s) => s.replace(/[\s.-]/g, ''))
  .refine((s) => s === '' || /^(\+212|00212|0)[5-7]\d{8}$/.test(s), 'Numéro marocain invalide (ex: 06 12 34 56 78)');

const profileSchema = z.object({
  displayName: z.string().trim().max(80).optional(),
  phone: phoneSchema.optional(),
  city: z.string().trim().max(60).optional(),
  address: z.string().trim().max(300).optional(),
});

function requireEmail(email?: string): string {
  if (!email) throw new HttpError(400, 'Ce compte n’a pas d’adresse e-mail');
  return email;
}

/** Appelé par le site à chaque connexion / inscription : crée ou met à jour users/{email} */
usersRouter.post('/me', requireAuth, async (req, res) => {
  const body = profileSchema.parse(req.body ?? {});
  const u = req.user!;
  const profile = await upsertUser({
    uid: u.uid,
    email: requireEmail(u.email),
    displayName: body.displayName || u.name,
    photoURL: u.picture,
    provider: u.provider,
    phone: body.phone || undefined,
  });
  res.json(profile);
});

/** Le client modifie son nom / téléphone (jamais son rôle) */
usersRouter.patch('/me', requireAuth, async (req, res) => {
  const body = profileSchema.parse(req.body);
  const id = userDocId(requireEmail(req.user!.email));
  if (!(await store.get(USERS, id))) throw new HttpError(404, 'Profil introuvable');
  await store.update(USERS, id, { ...body, updatedAt: nowIso() });
  res.json(await store.get<UserProfile>(USERS, id));
});

usersRouter.get('/', requireAdmin, async (_req, res) => {
  const users = await store.list<UserProfile>(USERS);
  res.json(users.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
});

usersRouter.patch('/:email/role', requireAdmin, async (req, res) => {
  const { role } = z.object({ role: z.enum(['admin', 'user']) }).parse(req.body);
  const email = userDocId(String(req.params.email));
  if (!(await store.get(USERS, email))) throw new HttpError(404, 'Utilisateur introuvable');
  if (email === userDocId(req.user!.email ?? '') && role !== 'admin') {
    throw new HttpError(400, 'Vous ne pouvez pas retirer votre propre rôle administrateur');
  }
  await setRole(email, role);
  res.json({ ok: true });
});
