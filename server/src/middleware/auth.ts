import type { NextFunction, Request, Response } from 'express';
import { adminAuth, firebaseEnabled } from '../lib/firebase.js';
import { getRole } from '../lib/users.js';
import { config } from '../config.js';

export interface AuthUser {
  uid: string;
  email?: string;
  name?: string;
  picture?: string;
  provider?: string;
  /** true si users/{email}.role === 'admin' */
  admin: boolean;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

/** Jeton spécial accepté uniquement en mode démo (sans Firebase), hors production */
export const DEMO_ADMIN_TOKEN = 'demo-admin';

export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return next();
  const token = header.slice(7);
  try {
    if (firebaseEnabled) {
      const decoded = await adminAuth().verifyIdToken(token);
      // Le rôle fait foi dans la collection `users` (document = e-mail)
      const role = decoded.email ? await getRole(decoded.email) : 'user';
      req.user = {
        uid: decoded.uid,
        email: decoded.email,
        name: decoded.name as string | undefined,
        picture: decoded.picture,
        provider: decoded.firebase?.sign_in_provider,
        admin: role === 'admin',
      };
    } else if (!config.isProd && token === DEMO_ADMIN_TOKEN) {
      req.user = { uid: 'demo-admin', email: 'admin@demo.local', name: 'Admin démo', admin: true };
    }
  } catch {
    // jeton invalide ou expiré : on continue en invité
  }
  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.user) return res.status(401).json({ error: 'Connexion requise' });
  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.user) return res.status(401).json({ error: 'Connexion requise' });
  if (!req.user.admin) return res.status(403).json({ error: 'Accès réservé aux administrateurs' });
  next();
}
