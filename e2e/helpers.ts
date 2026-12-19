/*
 * E2E テストの共通の道具。
 * Emulator には「Bearer owner」で問い合わせると、Security Rules を通さずに読み書きできる
 * （テストの準備と確認のためだけに使う。ブラウザの画面は、ふつうの人と同じくルールを通る）。
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';

export const PROJECT_ID = 'demo-amemaru';
export const BUCKET = 'demo-amemaru.appspot.com';
const FIRESTORE = `http://127.0.0.1:8080/v1/projects/${PROJECT_ID}/databases/(default)/documents`;
const STORAGE = `http://127.0.0.1:9199/v0/b/${BUCKET}/o`;
const OWNER = { Authorization: 'Bearer owner' };

type FirestoreValue = Record<string, unknown>;

/** Firestore のドキュメントを読む（なければ null） */
export async function readFirestoreDoc(path: string): Promise<Record<string, FirestoreValue> | null> {
  const response = await fetch(`${FIRESTORE}/${path}`, { headers: OWNER });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Firestore を読めませんでした（${response.status}）：${path}`);
  const body = (await response.json()) as { fields?: Record<string, FirestoreValue> };
  return body.fields ?? {};
}

/** 管理者として登録する（admins/{uid}） */
export async function registerAdmin(uid: string) {
  const response = await fetch(`${FIRESTORE}/admins/${uid}`, {
    method: 'PATCH',
    headers: { ...OWNER, 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: { role: { stringValue: 'admin' } } }),
  });
  if (!response.ok) throw new Error(`管理者を登録できませんでした（${response.status}）`);
}

/** Storage のファイルの情報（なければ null） */
export async function readStorageObject(path: string): Promise<{ contentType?: string; size?: string } | null> {
  const response = await fetch(`${STORAGE}/${encodeURIComponent(path)}`, { headers: OWNER });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Storage を読めませんでした（${response.status}）：${path}`);
  return (await response.json()) as { contentType?: string; size?: string };
}

/** ページのエラー（console.error と、捕まえられなかった例外）を集める */
export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    const text = [message.text(), message.location().url].filter(Boolean).join(' @ ');
    // Emulator を使っているという Firebase の注意書きは、エラーではない
    if (text.includes('emulator')) return;
    // 未公開・未解放のデータを Security Rules が断った（403）のは、期待どおりの動き
    if (text.includes('Failed to load resource') && text.includes('403')) return;
    errors.push(`console: ${text}`);
  });
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  return errors;
}

/** 1×1 の PNG（テスト用のサムネイル） */
const PIXEL_PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

/** YouTube への通信を、テスト用の小さな応答に置き換える（外のサイトに頼らない） */
export async function stubYouTube(context: BrowserContext) {
  await context.route('https://i.ytimg.com/**', (route) => route.fulfill({ status: 200, contentType: 'image/png', body: PIXEL_PNG }));
  await context.route('https://www.youtube-nocookie.com/**', (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>YouTube（テスト用）</title><p>YouTube（テスト用）</p>' }),
  );
}

/** 横にはみ出していないか */
export async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, '横にはみ出しています').toBeLessThanOrEqual(0);
}

/** スクリーンショットを、テストの結果に名前付きで残す（test-results の中に、名前のファイルでも置く） */
export async function snap(page: Page, name: string) {
  const path = test.info().outputPath(`${name.replace(/[\\/:*?"<>|]/g, '_')}.png`);
  await page.screenshot({ path, fullPage: true });
  await test.info().attach(name, { path, contentType: 'image/png' });
}

/** 小さな PNG 画像（お問い合わせの添付に使う） */
export function samplePng(): Buffer {
  // 64x40 の青い PNG
  return Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAEAAAAAoCAIAAADBrGu+AAAAT0lEQVR4Xu3RAQkAIQAEQTXNZzKdUeVTLMJMgjt2fvuMl62Xx/8cqClQU6CmQE2BmgI1BWoK1BSoKVBToKZATYGaAjUFagrUFKgpUFOgdgH9NgFycLlKoQAAAABJRU5ErkJggg==',
    'base64',
  );
}

/**
 * アクセシビリティの検査（axe）。違反があれば、規則と場所の一覧で失敗する。
 * rules を指定しないときは WCAG 2.1 の A・AA をすべて調べる。
 */
export async function expectAccessible(page: Page, where: string, rules?: string[]) {
  const builder = new AxeBuilder({ page });
  if (rules) builder.withRules(rules);
  else builder.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']);
  const { violations } = await builder.analyze();
  const found = violations.flatMap((violation) =>
    violation.nodes.map((node) => `${violation.id}（${violation.help}）: ${node.target.join(' ')}`),
  );
  expect(found, `${where} にアクセシビリティの問題があります`).toEqual([]);
}
