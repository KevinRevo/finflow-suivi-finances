import { deleteApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  doc,
  getFirestore,
  onSnapshot,
  setDoc,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import type { FinanceState } from '../types/finance';

export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
}

const CONFIG_STORAGE_KEY = 'finflow_firebase_config_v1';

// Pre-configured FinFlow Firebase project (public client config; access is strictly protected by Google Auth + Firestore Rules)
export const DEFAULT_FIREBASE_CONFIG: FirebaseWebConfig = {
  apiKey: 'AIzaSyDg91SfPIVGzUFbhpa5FZePjgDy77UtYxM',
  authDomain: 'finflow-kevin-2026.firebaseapp.com',
  projectId: 'finflow-kevin-2026',
  storageBucket: 'finflow-kevin-2026.firebasestorage.app',
  messagingSenderId: '216393611139',
  appId: '1:216393611139:web:40643d47b5afee106a68b6',
};

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;

export function getSavedFirebaseConfig(): FirebaseWebConfig | null {
  // 1. Check URL hash (#sync=<base64>) for 1-click PC -> Phone setup
  try {
    if (window.location.hash.startsWith('#sync=')) {
      const encoded = window.location.hash.slice('#sync='.length);
      const decoded = JSON.parse(atob(decodeURIComponent(encoded))) as Partial<FirebaseWebConfig>;
      if (decoded.apiKey && decoded.authDomain && decoded.projectId && decoded.appId) {
        const cfg = decoded as FirebaseWebConfig;
        localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(cfg));
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
        return cfg;
      }
    }
  } catch {
    // Ignore malformed hash
  }

  // 2. Check Vite env vars
  const envApiKey = import.meta.env.VITE_FIREBASE_API_KEY as string | undefined;
  const envAuthDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined;
  const envProjectId = import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined;
  const envAppId = import.meta.env.VITE_FIREBASE_APP_ID as string | undefined;
  if (envApiKey && envAuthDomain && envProjectId && envAppId) {
    return {
      apiKey: envApiKey,
      authDomain: envAuthDomain,
      projectId: envProjectId,
      appId: envAppId,
    };
  }

  // 3. Check localStorage override
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<FirebaseWebConfig>;
      if (parsed.apiKey && parsed.authDomain && parsed.projectId && parsed.appId) {
        return parsed as FirebaseWebConfig;
      }
    }
  } catch {
    // Ignore invalid JSON
  }

  // 4. Default pre-configured Firebase project
  return DEFAULT_FIREBASE_CONFIG;
}

export function saveFirebaseConfig(config: FirebaseWebConfig) {
  localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
}

export function clearFirebaseConfig() {
  localStorage.removeItem(CONFIG_STORAGE_KEY);
}

export function buildMagicSyncLink(config: FirebaseWebConfig): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  const encoded = encodeURIComponent(btoa(JSON.stringify(config)));
  return `${base}#sync=${encoded}`;
}

export function parseFirebaseConfigInput(rawText: string): FirebaseWebConfig | null {
  try {
    // Try direct JSON first
    const direct = JSON.parse(rawText) as Partial<FirebaseWebConfig>;
    if (direct.apiKey && direct.authDomain && direct.projectId && direct.appId) {
      return direct as FirebaseWebConfig;
    }
  } catch {
    // Try extracting JS object snippet pasted directly from Firebase Console
    const apiKey = rawText.match(/apiKey\s*:\s*["']([^"']+)["']/)?.[1];
    const authDomain = rawText.match(/authDomain\s*:\s*["']([^"']+)["']/)?.[1];
    const projectId = rawText.match(/projectId\s*:\s*["']([^"']+)["']/)?.[1];
    const appId = rawText.match(/appId\s*:\s*["']([^"']+)["']/)?.[1];
    if (apiKey && authDomain && projectId && appId) {
      return { apiKey, authDomain, projectId, appId };
    }
  }
  return null;
}

export async function initFirebase(config: FirebaseWebConfig): Promise<{ auth: Auth; db: Firestore }> {
  if (appInstance) {
    await deleteApp(appInstance).catch(() => undefined);
    appInstance = null;
    authInstance = null;
    dbInstance = null;
  }
  for (const existing of getApps()) {
    await deleteApp(existing).catch(() => undefined);
  }
  appInstance = initializeApp(config);
  authInstance = getAuth(appInstance);
  dbInstance = getFirestore(appInstance);
  return { auth: authInstance, db: dbInstance };
}

export function subscribeAuth(auth: Auth, cb: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, cb);
}

export async function loginWithGoogle(auth: Auth): Promise<User> {
  const provider = new GoogleAuthProvider();
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function logoutCloud(auth: Auth): Promise<void> {
  await signOut(auth);
}

export function subscribeCloudState(
  db: Firestore,
  uid: string,
  onRemoteState: (remote: FinanceState) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const ref = doc(db, 'users', uid, 'finflow', 'state');
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        const data = snap.data() as Partial<FinanceState>;
        if (Array.isArray(data.expenses) && Array.isArray(data.accounts)) {
          onRemoteState(data as FinanceState);
        }
      }
    },
    (err) => onError(err)
  );
}

export async function pushCloudState(db: Firestore, uid: string, state: FinanceState): Promise<void> {
  const ref = doc(db, 'users', uid, 'finflow', 'state');
  await setDoc(ref, { ...state, updatedAt: state.updatedAt || Date.now() }, { merge: false });
}
