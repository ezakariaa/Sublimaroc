import { readFileSync } from 'node:fs';
import { initializeApp, cert, type App, type ServiceAccount } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { config } from '../config.js';

/**
 * Clé du compte de service passée en variable : le JSON tel quel, ou encodé en base64 sur une ligne
 * (plus sûr à copier dans l'interface d'un hébergeur).
 */
function parseServiceAccount(raw: string): ServiceAccount {
  const text = raw.trim();
  const candidates = [text];
  if (!text.startsWith('{')) candidates.push(Buffer.from(text, 'base64').toString('utf8').trim());
  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed === 'object' && parsed.private_key && parsed.client_email) return parsed;
    } catch {
      // essai suivant
    }
  }
  throw new Error(
    'FIREBASE_SERVICE_ACCOUNT invalide : collez le contenu complet du fichier JSON (de { à }) ou sa version base64.',
  );
}

function loadServiceAccount(): ServiceAccount | undefined {
  if (config.serviceAccountJson) return parseServiceAccount(config.serviceAccountJson);
  if (config.serviceAccountPath) return JSON.parse(readFileSync(config.serviceAccountPath, 'utf8'));
  return undefined;
}

const serviceAccount = loadServiceAccount();

/** false = mode démo (base JSON locale, pas d'authentification Firebase) */
export const firebaseEnabled = Boolean(serviceAccount);

let app: App | undefined;
if (serviceAccount) {
  app = initializeApp({ credential: cert(serviceAccount), storageBucket: config.storageBucket });
}

function requireApp(): App {
  if (!app) throw new Error('Firebase non configuré');
  return app;
}

export const adminDb = () => getFirestore(requireApp());
export const adminAuth = () => getAuth(requireApp());
