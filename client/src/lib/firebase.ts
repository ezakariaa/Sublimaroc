import { initializeApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

/** Sans configuration web Firebase, le site fonctionne en mode démo (commandes invitées). */
export const firebaseEnabled = Boolean(firebaseConfig.apiKey);

export const auth: Auth | null = firebaseEnabled ? getAuth(initializeApp(firebaseConfig)) : null;
