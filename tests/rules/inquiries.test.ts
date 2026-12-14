/**
 * お問い合わせのセキュリティルールのテスト（Firestore と Storage）
 *   npm run emulators:test
 *
 * 送る内容は、フォームと同じ src/data/inquiry.ts で作る
 * （フォームが作る内容を、ルールが受け付けることも確かめるため）。
 */
import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, Timestamp, updateDoc } from 'firebase/firestore';
import { deleteObject, getBytes, ref, uploadBytes } from 'firebase/storage';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { buildInquiryPayload, EMPTY_FORM, generateInquiryId, type InquiryForm } from '../../src/data/inquiry';

let env: RulesTestEnvironment;

const ADMIN = 'admin-uid';
const PLAYER = 'player-uid';
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-amemaru',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
    storage: { rules: readFileSync('storage.rules', 'utf8') },
  });
});

afterAll(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.clearStorage();
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), `admins/${ADMIN}`), { role: 'admin' });
  });
});

const guestDb = () => env.unauthenticatedContext().firestore();
const playerDb = () => env.authenticatedContext(PLAYER).firestore();
const adminDb = () => env.authenticatedContext(ADMIN).firestore();
const guestStorage = () => env.unauthenticatedContext().storage();
const adminStorage = () => env.authenticatedContext(ADMIN).storage();

const form: InquiryForm = {
  ...EMPTY_FORM,
  category: 'question',
  playerName: 'Steve_01',
  body: '倉庫のページの増やし方を教えてください。',
  agreed: true,
};

/** フォームと同じ方法で作った、送る内容（作成日時はサーバーの時刻） */
function payload(overrides: Partial<InquiryForm> = {}, attachments: string[] = []) {
  return { ...buildInquiryPayload({ ...form, ...overrides }, attachments), createdAt: serverTimestamp() };
}

/** フォームを通さずに、そのままの内容で送る（ルールの穴を確かめる） */
function raw(data: Record<string, unknown>) {
  return { ...payload(), ...data };
}

function create(db: ReturnType<typeof guestDb>, data: Record<string, unknown>, id = generateInquiryId()) {
  return setDoc(doc(db, 'inquiries', id), data);
}

describe('問い合わせの作成（Firestore）', () => {
  it('だれでも（ログインしていなくても）作成できる', async () => {
    await assertSucceeds(create(guestDb(), payload()));
    await assertSucceeds(create(playerDb(), payload()));
  });

  it('フォームで入力できるすべての項目を入れても作成できる', async () => {
    const full = {
      occurredAt: '2026-12-24T21:30',
      location: 'その他',
      relatedPlayers: 'Alex, Steve',
      replyTo: 'steve.discord',
    };
    await assertSucceeds(
      create(
        guestDb(),
        payload(
          {
            ...full,
            category: 'bug',
            bugConditions: 'パーティが6人のとき',
            bugSteps: '1. 倉庫を開く\n2. 2ページ目を開く',
            bugExpected: 'アイテムが表示される',
            bugActual: '画面が閉じる',
            bugFrequency: 'always',
          },
          ['1.png', '2.jpg', '3.webp'],
        ),
      ),
    );
    await assertSucceeds(
      create(guestDb(), payload({ ...full, category: 'report', targetPlayer: 'Griefer_1', violation: '暴言' }, ['1.png'])),
    );
  });

  it('作成した人も含め、一般の人は読めない・直せない・消せない', async () => {
    const id = generateInquiryId();
    await assertSucceeds(create(playerDb(), payload(), id));
    await assertFails(getDoc(doc(playerDb(), 'inquiries', id)));
    await assertFails(getDoc(doc(guestDb(), 'inquiries', id)));
    await assertFails(getDocs(collection(guestDb(), 'inquiries')));
    await assertFails(updateDoc(doc(playerDb(), 'inquiries', id), { status: 'resolved' }));
    await assertFails(deleteDoc(doc(playerDb(), 'inquiries', id)));
  });

  it('同じ番号では上書きできない', async () => {
    const id = generateInquiryId();
    await assertSucceeds(create(guestDb(), payload(), id));
    await assertFails(create(guestDb(), payload({ body: '別の内容で上書きしようとする' }), id));
  });

  it('問い合わせ番号の形が違うと作成できない', async () => {
    for (const id of ['AML-2026124-ABCDEF', 'AML-20261224-ABCDE', 'AML-20261224-ABCDEO', 'AML-20261224-abcdef', 'my-id']) {
      await assertFails(create(guestDb(), payload(), id));
    }
  });

  it('必須の項目がないと作成できない', async () => {
    for (const key of ['category', 'playerName', 'body', 'status', 'createdAt', 'agreedToPrivacy']) {
      const data: Record<string, unknown> = payload();
      delete data[key];
      await assertFails(create(guestDb(), data));
    }
  });

  it('決まっていない項目は入れられない（管理者用メモなど）', async () => {
    await assertFails(create(guestDb(), raw({ adminNote: '自分で書いたメモ' })));
    await assertFails(create(guestDb(), raw({ priority: 'high' })));
  });

  it('カテゴリーは決まった5つだけ', async () => {
    await assertFails(create(guestDb(), raw({ category: 'spam' })));
  });

  it('対応状況は「未対応（new）」でしか作成できない', async () => {
    await assertFails(create(guestDb(), raw({ status: 'resolved' })));
  });

  it('作成日時はサーバーの時刻だけ', async () => {
    await assertFails(create(guestDb(), raw({ createdAt: Timestamp.fromMillis(Date.now() - 60_000) })));
  });

  it('プライバシーポリシーへの同意が必要', async () => {
    await assertFails(create(guestDb(), raw({ agreedToPrivacy: false })));
  });

  it('プレイヤー名は英数字とアンダースコア、3〜16文字', async () => {
    for (const playerName of ['ab', 'a'.repeat(17), 'あいう', 'has space', 'semi;colon']) {
      await assertFails(create(guestDb(), raw({ playerName })));
    }
    await assertSucceeds(create(guestDb(), raw({ playerName: 'abc' })));
    await assertSucceeds(create(guestDb(), raw({ playerName: 'A_'.repeat(8) })));
  });

  it('内容は10〜3000文字', async () => {
    await assertFails(create(guestDb(), raw({ body: 'あ'.repeat(9) })));
    await assertFails(create(guestDb(), raw({ body: 'あ'.repeat(3001) })));
    await assertSucceeds(create(guestDb(), raw({ body: 'あ'.repeat(10) })));
    await assertSucceeds(create(guestDb(), raw({ body: 'あ'.repeat(3000) })));
  });

  it('絵文字は2文字と数える（フォームの数え方と同じ）', async () => {
    await assertSucceeds(create(guestDb(), raw({ body: '😀'.repeat(1500) })));
    await assertFails(create(guestDb(), raw({ body: '😀'.repeat(1501) })));
    await assertSucceeds(create(guestDb(), raw({ body: '😀'.repeat(5) })));
    await assertFails(create(guestDb(), raw({ body: '😀'.repeat(4) })));
  });

  it('型が違うと作成できない', async () => {
    await assertFails(create(guestDb(), raw({ body: 1234567890 })));
    await assertFails(create(guestDb(), raw({ occurredAt: '2026-12-24T21:30' })));
    await assertFails(create(guestDb(), raw({ location: 12 })));
    await assertFails(create(guestDb(), raw({ location: '' })));
  });

  it('任意の項目にも文字数の上限がある', async () => {
    await assertFails(create(guestDb(), raw({ location: 'あ'.repeat(61) })));
    await assertFails(create(guestDb(), raw({ relatedPlayers: 'あ'.repeat(201) })));
    await assertFails(create(guestDb(), raw({ replyTo: 'a'.repeat(41) })));
  });

  it('違反報告は、対象のプレイヤー名が必須', async () => {
    await assertFails(create(guestDb(), raw({ category: 'report' })));
    await assertFails(create(guestDb(), raw({ category: 'report', report: { violation: '暴言' } })));
    await assertFails(create(guestDb(), raw({ category: 'report', report: { targetPlayer: 'あいう' } })));
    await assertSucceeds(create(guestDb(), raw({ category: 'report', report: { targetPlayer: 'Griefer_1' } })));
  });

  it('バグ報告・違反報告の項目は、そのカテゴリーでしか入れられない', async () => {
    await assertFails(create(guestDb(), raw({ report: { targetPlayer: 'Griefer_1' } })));
    await assertFails(create(guestDb(), raw({ bug: { steps: '手順' } })));
  });

  it('バグ報告の項目の検証', async () => {
    await assertFails(create(guestDb(), raw({ category: 'bug', bug: { frequency: 'never' } })));
    await assertFails(create(guestDb(), raw({ category: 'bug', bug: { steps: 'あ'.repeat(1001) } })));
    await assertFails(create(guestDb(), raw({ category: 'bug', bug: { other: 'x' } })));
    await assertFails(create(guestDb(), raw({ category: 'bug', bug: '手順' })));
  });

  it('添付ファイルの名前は 1.png など決まった形で、3つまで', async () => {
    await assertSucceeds(create(guestDb(), raw({ attachments: ['1.png', '2.gif'] })));
    await assertFails(create(guestDb(), raw({ attachments: [] })));
    await assertFails(create(guestDb(), raw({ attachments: ['1.png', '2.png', '3.png', '1.jpg'] })));
    await assertFails(create(guestDb(), raw({ attachments: ['1.png', '1.png'] })));
    await assertFails(create(guestDb(), raw({ attachments: ['../public/x.png'] })));
    await assertFails(create(guestDb(), raw({ attachments: ['4.png'] })));
    await assertFails(create(guestDb(), raw({ attachments: ['1.svg'] })));
  });
});

describe('問い合わせの管理（Firestore）', () => {
  const id = 'AML-20261224-ABCDEF';

  beforeEach(async () => {
    await assertSucceeds(create(guestDb(), payload(), id));
  });

  it('管理者は読める・対応状況とメモを更新できる・消せる', async () => {
    await assertSucceeds(getDoc(doc(adminDb(), 'inquiries', id)));
    await assertSucceeds(getDocs(collection(adminDb(), 'inquiries')));
    await assertSucceeds(updateDoc(doc(adminDb(), 'inquiries', id), { status: 'in_progress', adminNote: '確認中' }));
    await assertSucceeds(deleteDoc(doc(adminDb(), 'inquiries', id)));
  });
});

describe('問い合わせの添付（Storage）', () => {
  const id = 'AML-20261224-ABCDEF';

  /** 問い合わせを置く（createdAt は指定した時刻） */
  async function seedInquiry(attachments: string[], createdAt = Timestamp.now()) {
    await env.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'inquiries', id), { ...buildInquiryPayload(form, attachments), createdAt });
    });
  }

  const upload = (path: string, data: Uint8Array = PNG, contentType = 'image/png') =>
    uploadBytes(ref(guestStorage(), path), data, { contentType });

  it('送ったばかりの問い合わせに書いた名前なら、だれでも置ける', async () => {
    await seedInquiry(['1.png', '2.jpg']);
    await assertSucceeds(upload(`inquiries/${id}/1.png`));
    await assertSucceeds(upload(`inquiries/${id}/2.jpg`, PNG, 'image/jpeg'));
  });

  it('問い合わせに書いていない名前は置けない', async () => {
    await seedInquiry(['1.png']);
    await assertFails(upload(`inquiries/${id}/2.png`));
    await assertFails(upload(`inquiries/${id}/other.png`));
  });

  it('問い合わせがなければ置けない', async () => {
    await assertFails(upload(`inquiries/AML-20261224-ZZZZZZ/1.png`));
  });

  it('送ってから30分を過ぎると置けない', async () => {
    await seedInquiry(['1.png'], Timestamp.fromMillis(Date.now() - 31 * 60 * 1000));
    await assertFails(upload(`inquiries/${id}/1.png`));
  });

  it('画像以外（SVG・HTML など）は置けない', async () => {
    await seedInquiry(['1.png']);
    await assertFails(upload(`inquiries/${id}/1.png`, PNG, 'image/svg+xml'));
    await assertFails(upload(`inquiries/${id}/1.png`, PNG, 'text/html'));
  });

  it('5MBを超える画像は置けない', async () => {
    await seedInquiry(['1.png']);
    await assertFails(upload(`inquiries/${id}/1.png`, new Uint8Array(5 * 1024 * 1024 + 1)));
    await assertSucceeds(upload(`inquiries/${id}/1.png`, new Uint8Array(5 * 1024 * 1024)));
  });

  it('一度置いたファイルは上書きできない', async () => {
    await seedInquiry(['1.png']);
    await assertSucceeds(upload(`inquiries/${id}/1.png`));
    await assertFails(upload(`inquiries/${id}/1.png`));
  });

  it('置いた本人も含め、一般の人は読めない・消せない。管理者は読めて消せる', async () => {
    await seedInquiry(['1.png']);
    await assertSucceeds(upload(`inquiries/${id}/1.png`));
    await assertFails(getBytes(ref(guestStorage(), `inquiries/${id}/1.png`)));
    await assertFails(deleteObject(ref(guestStorage(), `inquiries/${id}/1.png`)));
    await assertSucceeds(getBytes(ref(adminStorage(), `inquiries/${id}/1.png`)));
    await assertSucceeds(deleteObject(ref(adminStorage(), `inquiries/${id}/1.png`)));
  });
});
