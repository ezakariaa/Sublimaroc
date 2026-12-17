import { readFileSync } from 'node:fs';
import { initializeApp, cert, type App, type ServiceAccount } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { config } from '../config.js';

function loadServiceAccount(): ServiceAccount | undefined {
  if (config.serviceAccountJson) return JSON.parse(config.serviceAccountJson);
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
