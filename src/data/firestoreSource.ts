import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  Timestamp,
  where,
  type DocumentData,
} from 'firebase/firestore/lite';
import { getDb } from '../lib/firebase';
import { NotVisibleError, type DataSource, type DocData, type Filter } from './source';

/** Firestore の Timestamp を Date に直す（入れ子の中も） */
export function fromFirestore(value: unknown): unknown {
  if (value instanceof Timestamp) return value.toDate();
  if (Array.isArray(value)) return value.map(fromFirestore);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fromFirestore(v)]));
  }
  return value;
}

function toFirestore(value: unknown): unknown {
  return value instanceof Date ? Timestamp.fromDate(value) : value;
}

function toDocData(id: string, data: DocumentData): DocData {
  return { ...(fromFirestore(data) as Record<string, unknown>), id };
}

/**
 * Security Rules に読み込みを断られたか。
 * Firestore Lite のエラーは instanceof FirestoreError が成り立たないことがあるので、code だけで判定する。
 */
export function isPermissionDenied(error: unknown): boolean {
  return (error as { code?: unknown } | null)?.code === 'permission-denied';
}

export function createFirestoreSource(): DataSource {
  return {
    async getDoc(path) {
      try {
        const snapshot = await getDoc(doc(getDb(), path));
        return snapshot.exists() ? toDocData(snapshot.id, snapshot.data()) : null;
      } catch (error) {
        if (isPermissionDenied(error)) throw new NotVisibleError(path);
        throw error;
      }
    },

    async query(collectionPath, filters: Filter[]) {
      try {
        const constraints = filters.map((f) => where(f.field, f.op, toFirestore(f.value)));
        const snapshot = await getDocs(query(collection(getDb(), collectionPath), ...constraints));
        return snapshot.docs.map((d) => toDocData(d.id, d.data()));
      } catch (error) {
        if (isPermissionDenied(error)) throw new NotVisibleError(collectionPath);
        throw error;
      }
    },
  };
}
