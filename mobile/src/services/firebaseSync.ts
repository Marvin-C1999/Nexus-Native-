import {Platform} from 'react-native';
import firebase from '@react-native-firebase/app';
import auth, {FirebaseAuthTypes} from '@react-native-firebase/auth';
import firestore, {FirebaseFirestoreTypes} from '@react-native-firebase/firestore';
import messaging from '@react-native-firebase/messaging';
import {GoogleSignin} from '@react-native-google-signin/google-signin';

// Provisioned Enterprise Firestore database ID from AI Studio
export const FIRESTORE_DATABASE_ID = 'ai-studio-0724ccd8-1051-4947-8843-5fa26e5d5295';
export const WEB_CLIENT_ID =
  '214808449258-9264vt18p6ethschshqcjjgde7n4q8e6.apps.googleusercontent.com';

export function configureGoogleSignIn() {
  GoogleSignin.configure({
    webClientId: WEB_CLIENT_ID,
    offlineAccess: false,
  });
}

export function getDb(): FirebaseFirestoreTypes.Module {
  const app = firebase.app();
  // Named Enterprise Firestore database binding
  return (firestore as unknown as (app: unknown, dbId?: string) => FirebaseFirestoreTypes.Module)(
    app,
    FIRESTORE_DATABASE_ID,
  );
}

export interface UserPublicProfile {
  uid: string;
  displayName: string;
  bio?: string;
  avatarPreset: 'indigo' | 'emerald' | 'amber' | 'slate';
  pushEnabled: boolean;
  updatedAt?: FirebaseFirestoreTypes.Timestamp;
}

export interface SyncItem {
  id: string;
  ownerId: string;
  title: string;
  details: string;
  priority: 'low' | 'medium' | 'high';
  status: 'active' | 'completed' | 'archived';
  platformSource: 'android' | 'ios' | 'web';
  createdAt?: FirebaseFirestoreTypes.Timestamp;
  updatedAt?: FirebaseFirestoreTypes.Timestamp;
}

export interface PushAlert {
  id: string;
  ownerId: string;
  title: string;
  body: string;
  channel: 'sync' | 'security' | 'release';
  read: boolean;
  createdAt?: FirebaseFirestoreTypes.Timestamp;
}

export async function signInWithGoogle(): Promise<FirebaseAuthTypes.UserCredential> {
  await GoogleSignin.hasPlayServices({showPlayServicesUpdateDialog: true});
  const response = await GoogleSignin.signIn();
  const idToken = response.data?.idToken;
  if (!idToken) {
    throw new Error('Google Sign-In did not return an ID token.');
  }
  const googleCredential = auth.GoogleAuthProvider.credential(idToken);
  return auth().signInWithCredential(googleCredential);
}

export async function signOutUser(): Promise<void> {
  try {
    await GoogleSignin.signOut();
  } catch {
    // Ignore if user signed in without Google Play Services session
  }
  await auth().signOut();
}

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    const db = getDb();
    await db.collection('test').doc('connection').get({source: 'server'});
    return true;
  } catch {
    return false;
  }
}

export async function ensureUserProfile(user: FirebaseAuthTypes.User): Promise<void> {
  const db = getDb();
  const publicRef = db.collection('users').doc(user.uid).collection('public').doc('profile');
  const privateRef = db.collection('users').doc(user.uid).collection('private').doc('settings');

  const publicSnap = await publicRef.get();
  if (!publicSnap.exists) {
    await publicRef.set({
      uid: user.uid,
      displayName: (user.displayName || 'Workspace Member').slice(0, 80),
      bio: 'Synced across Android, iOS, and Web.',
      avatarPreset: 'indigo',
      pushEnabled: true,
      updatedAt: firestore.FieldValue.serverTimestamp(),
    });
  }

  const privateSnap = await privateRef.get();
  if (!privateSnap.exists) {
    await privateRef.set({
      uid: user.uid,
      email: (user.email || '').slice(0, 160),
      topics: ['sync', 'security'],
      updatedAt: firestore.FieldValue.serverTimestamp(),
    });
  }
}

export async function updatePublicProfile(
  uid: string,
  updates: Partial<Pick<UserPublicProfile, 'displayName' | 'bio' | 'avatarPreset' | 'pushEnabled'>>,
): Promise<void> {
  const db = getDb();
  await db
    .collection('users')
    .doc(uid)
    .collection('public')
    .doc('profile')
    .update({
      ...updates,
      updatedAt: firestore.FieldValue.serverTimestamp(),
    });
}

export async function registerFcmDeviceToken(uid: string, email: string): Promise<string | null> {
  const authStatus = await messaging().requestPermission();
  const enabled =
    authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
    authStatus === messaging.AuthorizationStatus.PROVISIONAL;

  if (!enabled) {
    return null;
  }

  const token = await messaging().getToken();
  if (token) {
    const db = getDb();
    await db
      .collection('users')
      .doc(uid)
      .collection('private')
      .doc('settings')
      .set(
        {
          uid,
          email: email.slice(0, 160),
          fcmToken: token.slice(0, 512),
          topics: ['sync', 'security'],
          updatedAt: firestore.FieldValue.serverTimestamp(),
        },
        {merge: true},
      );
    await messaging().subscribeToTopic('sync');
  }
  return token;
}

export async function createSyncItem(
  uid: string,
  title: string,
  details: string,
  priority: 'low' | 'medium' | 'high',
): Promise<void> {
  const db = getDb();
  const id = `item_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  await db
    .collection('syncItems')
    .doc(id)
    .set({
      id,
      ownerId: uid,
      title: title.trim().slice(0, 120),
      details: details.trim().slice(0, 500),
      priority,
      status: 'active',
      platformSource: Platform.OS === 'ios' ? 'ios' : 'android',
      createdAt: firestore.FieldValue.serverTimestamp(),
      updatedAt: firestore.FieldValue.serverTimestamp(),
    });
}

export async function updateSyncItemStatus(
  itemId: string,
  status: 'active' | 'completed' | 'archived',
): Promise<void> {
  const db = getDb();
  await db.collection('syncItems').doc(itemId).update({
    status,
    platformSource: Platform.OS === 'ios' ? 'ios' : 'android',
    updatedAt: firestore.FieldValue.serverTimestamp(),
  });
}

export async function logPushAlert(
  uid: string,
  title: string,
  body: string,
  channel: 'sync' | 'security' | 'release',
): Promise<void> {
  const db = getDb();
  const id = `alert_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  await db.collection('pushAlerts').doc(id).set({
    id,
    ownerId: uid,
    title: title.trim().slice(0, 120),
    body: body.trim().slice(0, 300),
    channel,
    read: false,
    createdAt: firestore.FieldValue.serverTimestamp(),
  });
}
