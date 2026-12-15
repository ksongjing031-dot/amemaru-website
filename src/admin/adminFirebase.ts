/*
 * 管理画面から Firebase を使うための関数（管理画面のファイルにだけ入る）
 */
import {
  connectAuthEmulator,
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type Auth,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore/lite';
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { fromFirestore } from '../data/firestoreSource';
import { startAppCheck } from '../lib/appCheck';
import { useEmulators } from '../lib/config';
import { EMULATOR_HOST, EMULATOR_PORTS, getDb, getFirebaseApp } from '../lib/firebase';
import { getAppStorage } from '../lib/storage';

let auth: Auth | undefined;

export function getAdminAuth(): Auth {
  if (!auth) {
    startAppCheck();
    auth = getAuth(getFirebaseApp());
    if (useEmulators) connectAuthEmulator(auth, `http://${EMULATOR_HOST}:${EMULATOR_PORTS.auth}`, { disableWarnings: true });
  }
  return auth;
}

export function signInWithGoogle() {
  return signInWithPopup(getAdminAuth(), new GoogleAuthProvider());
}

export function signOutAdmin() {
  return signOut(getAdminAuth());
}

export function currentUid(): string {
  return getAdminAuth().currentUser?.uid ?? 'unknown';
}

/** 自分が admins に登録されているか */
export async function isRegisteredAdmin(uid: string): Promise<boolean> {
  const snapshot = await getDoc(doc(getDb(), 'admins', uid));
  return snapshot.exists();
}

export type AdminDoc = Record<string, unknown> & { id: string; path: string };

function toAdminDoc(path: string, id: string, data: DocumentData): AdminDoc {
  return { ...(fromFirestore(data) as Record<string, unknown>), id, path };
}

export async function readDoc(path: string): Promise<AdminDoc | null> {
  const snapshot = await getDoc(doc(getDb(), path));
  return snapshot.exists() ? toAdminDoc(path, snapshot.id, snapshot.data()) : null;
}

export async function listDocs(collectionPath: string): Promise<AdminDoc[]> {
  const snapshot = await getDocs(collection(getDb(), collectionPath));
  return snapshot.docs.map((d) => toAdminDoc(`${collectionPath}/${d.id}`, d.id, d.data()));
}

export async function listWhere(collectionPath: string, field: string, value: unknown): Promise<AdminDoc[]> {
  const snapshot = await getDocs(query(collection(getDb(), collectionPath), where(field, '==', value)));
  return snapshot.docs.map((d) => toAdminDoc(`${collectionPath}/${d.id}`, d.id, d.data()));
}

/** 保存する（更新日時と更新者を必ず記録する） */
export async function saveDoc(path: string, data: Record<string, unknown>, { isNew = false } = {}) {
  const clean = Object.fromEntries(Object.entries(data).filter(([key]) => !['id', 'path'].includes(key)));
  const meta: Record<string, unknown> = { updatedAt: serverTimestamp(), updatedBy: currentUid() };
  if (isNew) meta.createdAt = serverTimestamp();
  await setDoc(doc(getDb(), path), { ...clean, ...meta }, { merge: true });
}

export async function removeDoc(path: string) {
  await deleteDoc(doc(getDb(), path));
}

/** 新しいドキュメントのID（お知らせなど） */
export function newId(collectionPath: string): string {
  return doc(collection(getDb(), collectionPath)).id;
}

/** いくつかのドキュメントをまとめて更新する（すべて成功するか、すべて失敗する） */
export async function updateMany(changes: Array<{ path: string; data: Record<string, unknown> }>) {
  const batch = writeBatch(getDb());
  const meta = { updatedAt: serverTimestamp(), updatedBy: currentUid() };
  for (const change of changes) batch.set(doc(getDb(), change.path), { ...change.data, ...meta }, { merge: true });
  await batch.commit();
}

export { serverTimestamp };

// ---------- 画像のアップロード ----------

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export function validateImage(file: File): string | null {
  if (!IMAGE_TYPES.includes(file.type)) return 'PNG・JPEG・WebP・GIF の画像を選んでください。';
  if (file.size > MAX_IMAGE_BYTES) return '画像は10MBまでです。';
  return null;
}

/** public/ に画像を置き、表示用のURLを返す */
export async function uploadPublicImage(file: File, folder: string): Promise<string> {
  const error = validateImage(file);
  if (error) throw new Error(error);
  startAppCheck();
  const storage = getAppStorage();
  const safeName = file.name.replace(/[^\w.-]/g, '_');
  const objectRef = ref(storage, `public/${folder}/${Date.now()}-${safeName}`);
  await uploadBytes(objectRef, file, {
    contentType: file.type,
    cacheControl: 'public, max-age=31536000, immutable',
  });
  return getDownloadURL(objectRef);
}

// ---------- 問い合わせの添付 ----------

/** 添付画像の表示用URL（なければ null） */
export async function inquiryAttachmentUrl(inquiryId: string, name: string): Promise<string | null> {
  startAppCheck();
  try {
    return await getDownloadURL(ref(getAppStorage(), `inquiries/${inquiryId}/${name}`));
  } catch (error) {
    if ((error as { code?: string } | null)?.code === 'storage/object-not-found') return null;
    throw error;
  }
}

/** 問い合わせを、添付画像ごと消す */
export async function removeInquiry(inquiryId: string, attachmentNames: string[]) {
  startAppCheck();
  await Promise.all(
    attachmentNames.map(async (name) => {
      try {
        await deleteObject(ref(getAppStorage(), `inquiries/${inquiryId}/${name}`));
      } catch (error) {
        // 届いていなかった画像は、消すものがないので気にしない
        if ((error as { code?: string } | null)?.code !== 'storage/object-not-found') throw error;
      }
    }),
  );
  await removeDoc(`inquiries/${inquiryId}`);
}
