import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onIdTokenChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, firebaseEnabled } from '../lib/firebase';
import { api, setTokenProvider } from '../lib/api';
import type { UserProfile } from '../lib/types';

export interface AppUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  /** Rôle lu dans la collection Firestore `users` (document = e-mail) */
  admin: boolean;
}

interface AuthContextValue {
  user: AppUser | null;
  /** Document users/{email} */
  profile: UserProfile | null;
  loading: boolean;
  firebaseEnabled: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  saveProfile: (data: { displayName?: string; phone?: string; city?: string; address?: string }) => Promise<void>;
  /** Mode démo uniquement : connexion administrateur sans Firebase */
  demoAdminLogin: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const DEMO_KEY = 'sm_demo_admin';
const DEMO_USER: AppUser = { uid: 'demo-admin', email: 'admin@demo.local', displayName: 'Admin démo', admin: true };

const toAppUser = (fbUser: User, profile: UserProfile | null): AppUser => ({
  uid: fbUser.uid,
  email: fbUser.email,
  displayName: profile?.displayName ?? fbUser.displayName,
  admin: profile?.role === 'admin',
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  /** Crée / met à jour users/{email} côté serveur et récupère le rôle */
  const syncProfile = useCallback(async (displayName?: string) => {
    try {
      const p = await api.post<UserProfile>('/users/me', displayName ? { displayName } : {});
      setProfile(p);
      return p;
    } catch {
      setProfile(null);
      return null;
    }
  }, []);

  useEffect(() => {
    if (!auth) {
      const demo = Boolean(localStorage.getItem(DEMO_KEY));
      setTokenProvider(async () => (localStorage.getItem(DEMO_KEY) ? 'demo-admin' : null));
      setUser(demo ? DEMO_USER : null);
      if (demo) syncProfile();
      setLoading(false);
      return;
    }
    const a = auth;
    setTokenProvider(async () => (a.currentUser ? a.currentUser.getIdToken() : null));
    let lastUid: string | null = null;
    // onIdTokenChanged se déclenche aussi au rafraîchissement horaire du jeton :
    // on ne synchronise le profil que lorsqu'un nouvel utilisateur se connecte.
    const unsubscribe = onIdTokenChanged(a, async (fbUser) => {
      if (!fbUser) {
        lastUid = null;
        setUser(null);
        setProfile(null);
        setLoading(false);
        return;
      }
      if (fbUser.uid !== lastUid) {
        lastUid = fbUser.uid;
        const p = await syncProfile();
        setUser(toAppUser(fbUser, p));
      }
      setLoading(false);
    });
    return unsubscribe;
  }, [syncProfile]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      loading,
      firebaseEnabled,
      login: async (email, password) => {
        await signInWithEmailAndPassword(auth!, email, password);
      },
      register: async (name, email, password) => {
        const cred = await createUserWithEmailAndPassword(auth!, email, password);
        await updateProfile(cred.user, { displayName: name });
        // Le premier enregistrement a pu partir sans le nom : on le complète
        const p = await syncProfile(name);
        setUser(toAppUser(cred.user, p));
      },
      loginWithGoogle: async () => {
        await signInWithPopup(auth!, new GoogleAuthProvider());
      },
      resetPassword: async (email) => {
        await sendPasswordResetEmail(auth!, email);
      },
      logout: async () => {
        if (auth) await signOut(auth);
        localStorage.removeItem(DEMO_KEY);
        setUser(null);
        setProfile(null);
      },
      saveProfile: async (data) => {
        const p = await api.patch<UserProfile>('/users/me', data);
        setProfile(p);
        setUser((u) => (u ? { ...u, displayName: p.displayName ?? u.displayName } : u));
      },
      demoAdminLogin: () => {
        localStorage.setItem(DEMO_KEY, '1');
        setUser(DEMO_USER);
        syncProfile();
      },
    }),
    [user, profile, loading, syncProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit être utilisé dans AuthProvider');
  return ctx;
}

/** Traduit les codes d'erreur Firebase Auth */
export function authErrorMessage(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  const map: Record<string, string> = {
    'auth/invalid-credential': 'E-mail ou mot de passe incorrect.',
    'auth/wrong-password': 'E-mail ou mot de passe incorrect.',
    'auth/user-not-found': 'Aucun compte avec cet e-mail.',
    'auth/email-already-in-use': 'Un compte existe déjà avec cet e-mail.',
    'auth/weak-password': 'Le mot de passe doit contenir au moins 6 caractères.',
    'auth/invalid-email': 'Adresse e-mail invalide.',
    'auth/popup-closed-by-user': 'Fenêtre de connexion fermée.',
    'auth/too-many-requests': 'Trop de tentatives, réessayez plus tard.',
  };
  return map[code] ?? 'Une erreur est survenue. Réessayez.';
}
