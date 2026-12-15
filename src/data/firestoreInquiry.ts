import { doc, serverTimestamp, setDoc } from 'firebase/firestore/lite';
import { ref, uploadBytes } from 'firebase/storage';
import { startAppCheck } from '../lib/appCheck';
import { getDb } from '../lib/firebase';
import { getAppStorage } from '../lib/storage';
import { generateInquiryId, type InquiryPayload } from './inquiry';
import type { InquiryAttachment, SendResult } from './inquirySender';

function isPermissionDenied(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === 'permission-denied';
}

async function createInquiry(id: string, payload: InquiryPayload) {
  await setDoc(doc(getDb(), 'inquiries', id), { ...payload, createdAt: serverTimestamp() });
}

/**
 * 1. 問い合わせ番号を決めて、問い合わせを作る（Security Rules が中身を検証する）
 * 2. 添付ファイルを inquiries/{番号}/ に置く（ルールが「送ったばかりの問い合わせに書いた名前か」を確かめる）
 * 添付が送れなくても、問い合わせ自体は受け付けたことにして、送れなかった数を返す。
 */
export async function sendFirestoreInquiry(payload: InquiryPayload, attachments: InquiryAttachment[]): Promise<SendResult> {
  // スパム対策（reCAPTCHA）。Storage では、これがないと添付を置けない
  startAppCheck();

  let id = generateInquiryId();
  try {
    await createInquiry(id, payload);
  } catch (error) {
    // まれに番号が重なると「上書き」になって断られるので、番号を変えて1回だけ送り直す
    if (!isPermissionDenied(error)) throw error;
    id = generateInquiryId();
    await createInquiry(id, payload);
  }

  const storage = getAppStorage();
  const results = await Promise.allSettled(
    attachments.map((attachment) =>
      uploadBytes(ref(storage, `inquiries/${id}/${attachment.name}`), attachment.file, {
        contentType: attachment.file.type,
      }),
    ),
  );
  const failed = results.filter((result) => result.status === 'rejected');
  for (const result of failed) console.error('[contact] 添付ファイルを送れませんでした', (result as PromiseRejectedResult).reason);
  return { id, failedUploads: failed.length };
}
