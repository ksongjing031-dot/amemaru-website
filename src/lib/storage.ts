import { connectStorageEmulator, getStorage, type FirebaseStorage } from 'firebase/storage';
import { useEmulators } from './config';
import { EMULATOR_HOST, EMULATOR_PORTS, getFirebaseApp } from './firebase';

/*
 * Storage（画像の置き場所）。問い合わせのページと管理画面でだけ読み込む。
 */

let storage: FirebaseStorage | undefined;

export function getAppStorage(): FirebaseStorage {
  if (!storage) {
    storage = getStorage(getFirebaseApp());
    if (useEmulators) connectStorageEmulator(storage, EMULATOR_HOST, EMULATOR_PORTS.storage);
  }
  return storage;
}
