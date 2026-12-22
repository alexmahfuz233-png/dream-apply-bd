import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import { OperationType } from '../types';

export const firebaseConfig = {
  apiKey: 'AIzaSyBm1fT5Vpr23QkCjU8tD_XAQJOOt7XGuVw',
  authDomain: 'dream-apply-bd.firebaseapp.com',
  projectId: 'dream-apply-bd',
  storageBucket: 'dream-apply-bd.firebasestorage.app',
  messagingSenderId: '346729762474',
  appId: '1:346729762474:web:3e3693f83468f6af908ad3',
};

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const db = getFirestore(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const AUTHORIZED_ADMIN_EMAILS = [
  'hshasan24356@gmail.com',
  'alexmahfuz233@gmail.com',
];

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    return true;
  }
}

export function isAuthorizedAdminEmail(email?: string | null, verified?: boolean): boolean {
  if (!email || !verified) return false;
  return AUTHORIZED_ADMIN_EMAILS.includes(email.toLowerCase());
}

export function generateApplicationId(): string {
  const year = new Date().getFullYear();
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let suffix = '';
  for (let i = 0; i < bytes.length; i++) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `DAB-${year}-${suffix}`;
}

export function maskApplicantName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '***';
  return parts
    .slice(0, 3)
    .map((p) => {
      if (p.length <= 1) return '*';
      return p[0] + '*'.repeat(Math.min(3, p.length - 1));
    })
    .join(' ');
}

export function formatTimestamp(
  value: { seconds: number; nanoseconds: number } | string | undefined,
  lang: 'bn' | 'en'
): string {
  if (!value) return '—';
  let date: Date;
  if (typeof value === 'string') {
    date = new Date(value);
  } else if (typeof value.seconds === 'number') {
    date = new Date(value.seconds * 1000);
  } else {
    return '—';
  }
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-GB', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
