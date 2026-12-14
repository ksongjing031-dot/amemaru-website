/*
 * お問い合わせを送る。
 * ふだんは Firestore と Storage に送る。画面の確認用に `vite --mode mock` で起動したときだけ、
 * 送ったふりをする（本番のビルドには含まれない）。
 */
import type { InquiryPayload } from './inquiry';

export interface InquiryAttachment {
  /** 保存名（1.png など。送る内容の attachments と同じ順番） */
  name: string;
  file: Blob;
}

/** 送った結果を、完了画面のために残しておく場所（sessionStorage） */
export const SEND_RESULT_KEY = 'amemaru:contact:result';

export interface SendResult {
  /** 問い合わせ番号 */
  id: string;
  /** 送れなかった添付ファイルの数 */
  failedUploads: number;
}

export async function sendInquiry(payload: InquiryPayload, attachments: InquiryAttachment[]): Promise<SendResult> {
  if (import.meta.env.MODE === 'mock') {
    const { sendMockInquiry } = await import('./mockInquiry');
    return sendMockInquiry(payload, attachments);
  }
  const { sendFirestoreInquiry } = await import('./firestoreInquiry');
  return sendFirestoreInquiry(payload, attachments);
}

/** 送信に失敗したときに出す文 */
export function sendErrorMessage(error: unknown): string {
  const code = (error as { code?: string } | null)?.code ?? '';
  if (code.includes('unavailable') || code.includes('network') || code.includes('deadline')) {
    return '通信できませんでした。電波の良いところで、もう一度「送信する」を押してください。';
  }
  if (code.includes('permission-denied')) {
    return '送信を受け付けられませんでした。入力内容を確かめて、もう一度お試しください。何度も続くときは、時間をおいてからお試しください。';
  }
  return '送信できませんでした。しばらくしてから、もう一度お試しください。';
}
