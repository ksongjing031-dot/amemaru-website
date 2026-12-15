/*
 * 画面の確認用（vite --mode mock のときだけ）：送ったふりをする。
 * 何も保存しない。本文に「失敗」と書くと送信の失敗を、「画像」と書くと添付の失敗を試せる。
 */
import { generateInquiryId, type InquiryPayload } from './inquiry';
import type { InquiryAttachment, SendResult } from './inquirySender';

export async function sendMockInquiry(payload: InquiryPayload, attachments: InquiryAttachment[]): Promise<SendResult> {
  await new Promise((resolve) => setTimeout(resolve, 800));
  if (payload.body.includes('失敗')) {
    throw Object.assign(new Error('【ダミー】送信の失敗'), { code: 'unavailable' });
  }
  console.info('[mock] お問い合わせ（保存はしていません）', payload, attachments);
  return { id: generateInquiryId(), failedUploads: payload.body.includes('画像') ? attachments.length : 0 };
}
