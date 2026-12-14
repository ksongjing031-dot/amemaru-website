import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore/lite';
import { firebaseConfig, isFirebaseConfigured, useEmulators } from './config';

/*
 * 公開ページは Firestore Lite（読み込みが軽い版）だけを使う。
 * Authentication・Storage・App Check は、管理画面と問い合わせのページで
 * 必要になったときに読み込む（公開ページの表示を遅くしないため）。
 */

export const EMULATOR_HOST = '127.0.0.1';
export const EMULATOR_PORTS = {
  firestore: 8080,
  auth: 9099,
  storage: 9199,
} as const;

let app: FirebaseApp | undefined;
let db: Firestore | undefined;

export class FirebaseNotConfiguredError extends Error {
  constructor() {
    super('Firebase の設定値がまだありません');
    this.name = 'FirebaseNotConfiguredError';
  }
}

export function getFirebaseApp(): FirebaseApp {
  if (!isFirebaseConfigured) throw new FirebaseNotConfiguredError();
  if (!app) app = getApps()[0] ?? initializeApp(firebaseConfig);
  return app;
}

export function getDb(): Firestore {
  if (!db) {
    db = getFirestore(getFirebaseApp());
    if (useEmulators) connectFirestoreEmulator(db, EMULATOR_HOST, EMULATOR_PORTS.firestore);
  }
  return db;
}
