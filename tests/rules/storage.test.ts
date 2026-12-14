/**
 * Storage のセキュリティルールのテスト（Firebase Emulator の中で動かす）
 *   npm run emulators:test
 */
import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, setDoc } from 'firebase/firestore';
import { getBytes, ref, uploadBytes } from 'firebase/storage';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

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
    await uploadBytes(ref(context.storage(), 'public/sample.png'), PNG, { contentType: 'image/png' });
    await uploadBytes(ref(context.storage(), 'inquiries/AML-20261224-ABCDEF/0.png'), PNG, {
      contentType: 'image/png',
    });
  });
});

const guest = () => env.unauthenticatedContext().storage();
const player = () => env.authenticatedContext(PLAYER).storage();
const admin = () => env.authenticatedContext(ADMIN).storage();

describe('サイト掲載用の画像（public/）', () => {
  it('全員が読める', async () => {
    await assertSucceeds(getBytes(ref(guest(), 'public/sample.png')));
  });

  it('一般の人はアップロードできない', async () => {
    await assertFails(uploadBytes(ref(guest(), 'public/new.png'), PNG, { contentType: 'image/png' }));
    await assertFails(uploadBytes(ref(player(), 'public/new.png'), PNG, { contentType: 'image/png' }));
  });

  it('管理者は画像をアップロードできる', async () => {
    await assertSucceeds(uploadBytes(ref(admin(), 'public/new.png'), PNG, { contentType: 'image/png' }));
  });

  it('管理者でも、画像以外（SVG など）はアップロードできない', async () => {
    await assertFails(uploadBytes(ref(admin(), 'public/x.svg'), PNG, { contentType: 'image/svg+xml' }));
    await assertFails(uploadBytes(ref(admin(), 'public/x.html'), PNG, { contentType: 'text/html' }));
  });
});

describe('問い合わせの添付（inquiries/）', () => {
  it('一般の人は読めない', async () => {
    await assertFails(getBytes(ref(guest(), 'inquiries/AML-20261224-ABCDEF/0.png')));
    await assertFails(getBytes(ref(player(), 'inquiries/AML-20261224-ABCDEF/0.png')));
  });

  it('管理者は読める', async () => {
    await assertSucceeds(getBytes(ref(admin(), 'inquiries/AML-20261224-ABCDEF/0.png')));
  });
});

describe('ルールに書いていない場所', () => {
  it('誰も読み書きできない', async () => {
    await assertFails(uploadBytes(ref(admin(), 'other/x.png'), PNG, { contentType: 'image/png' }));
  });
});
