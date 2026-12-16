import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  OAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  setPersistence,
  browserLocalPersistence,
  onAuthStateChanged,
  User,
  UserCredential,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  fetchSignInMethodsForEmail,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  deleteDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  addDoc,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

setPersistence(auth, browserLocalPersistence).catch((err) => {
  console.warn('Could not set Firebase Auth local persistence:', err);
});

export const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('email');
googleProvider.addScope('profile');
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const microsoftProvider = new OAuthProvider('microsoft.com');
microsoftProvider.addScope('email');
microsoftProvider.addScope('profile');
microsoftProvider.addScope('user.read');
microsoftProvider.setCustomParameters({ prompt: 'select_account' });

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

export interface EnsureUserProfileOverrides {
  email?: string | null;
  displayName?: string | null;
  mobileNumber?: string;
  photoURL?: string | null;
  location?: string;
  typicalCrops?: string;
  farmingPractices?: string;
  weatherPatterns?: string;
  soilType?: string;
  waterSources?: string;
  nearbyFlora?: string;
  favoriteCrops?: unknown[];
}

export async function ensureUserProfileDocument(
  firebaseUser: User,
  overrides: EnsureUserProfileOverrides = {}
): Promise<boolean> {
  const uid = firebaseUser.uid;
  const profileRef = doc(db, 'users', uid);

  const cleanEmail = (overrides.email ?? firebaseUser.email ?? '').trim().slice(0, 320);
  const cleanDisplayName = (overrides.displayName ?? firebaseUser.displayName ?? '').trim().slice(0, 200);
  const cleanPhone = (overrides.mobileNumber ?? firebaseUser.phoneNumber ?? '').trim().slice(0, 30);
  const cleanPhotoUrl = (overrides.photoURL ?? firebaseUser.photoURL ?? '').trim().slice(0, 2048);

  try {
    const snap = await getDoc(profileRef);

    if (!snap.exists()) {
      const createPayload: Record<string, unknown> = {
        uid,
        email: cleanEmail,
        displayName: cleanDisplayName,
        location: (overrides.location || 'Not Specified').slice(0, 500),
        locationPermission: 'prompt',
        liveLocation: null,
        typicalCrops: (overrides.typicalCrops || 'Not Specified').slice(0, 1000),
        farmingPractices: (overrides.farmingPractices || 'Traditional / Sustainable').slice(0, 1000),
        weatherPatterns: (overrides.weatherPatterns || 'Not Specified').slice(0, 500),
        soilType: (overrides.soilType || 'Not Specified').slice(0, 500),
        waterSources: (overrides.waterSources || 'Not Specified').slice(0, 500),
        nearbyFlora: (overrides.nearbyFlora || 'Not Specified').slice(0, 500),
        favoriteCrops: Array.isArray(overrides.favoriteCrops)
          ? overrides.favoriteCrops.slice(0, 100)
          : [],
        role: 'user',
        status: 'active',
        createdAt: serverTimestamp(),
        lastLogin: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (cleanPhone) {
        createPayload.mobileNumber = cleanPhone;
      }
      if (cleanPhotoUrl) {
        createPayload.photoURL = cleanPhotoUrl;
      }
      await setDoc(profileRef, createPayload);
      return true;
    }

    const existing = snap.data() || {};
    const updatePayload: Record<string, unknown> = {
      location:
        typeof existing.location === 'string' && existing.location.trim()
          ? existing.location.slice(0, 500)
          : (overrides.location || 'Not Specified').slice(0, 500),
      typicalCrops:
        typeof existing.typicalCrops === 'string' && existing.typicalCrops.trim()
          ? existing.typicalCrops.slice(0, 1000)
          : (overrides.typicalCrops || 'Not Specified').slice(0, 1000),
      farmingPractices:
        typeof existing.farmingPractices === 'string' && existing.farmingPractices.trim()
          ? existing.farmingPractices.slice(0, 1000)
          : (overrides.farmingPractices || 'Traditional / Sustainable').slice(0, 1000),
      lastLogin: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (!existing.uid) {
      updatePayload.uid = uid;
    }
    if (cleanEmail && !existing.email) {
      updatePayload.email = cleanEmail;
    }
    if (cleanDisplayName && (!existing.displayName || overrides.displayName)) {
      updatePayload.displayName = cleanDisplayName;
    }
    if (cleanPhone && (!existing.mobileNumber || overrides.mobileNumber)) {
      updatePayload.mobileNumber = cleanPhone;
    }
    if (cleanPhotoUrl && (!existing.photoURL || overrides.photoURL)) {
      updatePayload.photoURL = cleanPhotoUrl;
    }

    await setDoc(profileRef, updatePayload, { merge: true });
    return true;
  } catch (err) {
    console.warn('Could not sync user profile document:', err);
    return false;
  }
}

export {
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  fetchSignInMethodsForEmail,
  signOut,
  updateProfile,
  type User,
  type UserCredential,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  deleteDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  addDoc,
  serverTimestamp,
  Timestamp,
};

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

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

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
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
