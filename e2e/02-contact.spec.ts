/*
 * お問い合わせ：送ると問い合わせ番号が出て、内容と画像が保存されること。
 * ロボット対策の欄に入力があると、送らないこと。
 */
import { expect, test } from '@playwright/test';
import { collectErrors, readFirestoreDoc, readStorageObject, samplePng, snap } from './helpers';

const ID_PATTERN = /AML-\d{8}-[2-9A-HJKMNP-Z]{6}/;

test('お問い合わせを送ると、問い合わせ番号が出て、内容と画像が保存される', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/contact?category=bug');
  await expect(page.getByLabel('バグ・不具合報告')).toBeChecked();

  await page.locator('#contact-playerName').fill('E2E_Player');
  await page.locator('#contact-replyTo').fill('e2e.discord');
  await page.locator('#contact-bugSteps').fill('1. 倉庫を開く\n2. 2ページ目を開く');
  await page.getByLabel('毎回起きる').check();
  await page.locator('#contact-body').fill('E2E テストからのお問い合わせです。倉庫の2ページ目が開けません。');
  await page.locator('#contact-occurredAt').fill('2026-12-24T21:30');
  // 選択肢は「解放済みの階」「足した場所」「その他」だけ（未解放の階は出ない）
  const options = await page.locator('#contact-location option').allInnerTexts();
  expect(options.join(' ')).not.toContain('見えてはいけない');
  expect(options).toContain('その他');
  await page.locator('#contact-location').selectOption('その他');
  await page.locator('#attachments').setInputFiles({ name: 'shot.png', mimeType: 'image/png', buffer: samplePng() });
  await expect(page.locator('img[alt^="1枚目"]')).toBeVisible();
  await page.locator('#field-agreed input[type=checkbox]').check();
  await snap(page, '入力');

  await page.getByRole('button', { name: '入力内容を確認する' }).click();
  await expect(page.getByRole('heading', { name: '入力内容の確認' })).toBeVisible();
  await snap(page, '確認');

  await page.getByRole('button', { name: '送信する' }).click();
  await page.waitForURL('**/contact/complete');
  const idText = await page.getByText(ID_PATTERN).first().textContent();
  const id = idText?.match(ID_PATTERN)?.[0];
  expect(id, '問い合わせ番号が表示されていません').toBeTruthy();
  await snap(page, '完了');

  // 保存された内容（Emulator に直接問い合わせて確かめる）
  const saved = await readFirestoreDoc(`inquiries/${id}`);
  expect(saved).not.toBeNull();
  expect(saved?.playerName).toEqual({ stringValue: 'E2E_Player' });
  expect(saved?.category).toEqual({ stringValue: 'bug' });
  expect(saved?.status).toEqual({ stringValue: 'new' });
  expect(saved?.replyTo).toEqual({ stringValue: 'e2e.discord' });
  expect(saved?.attachments).toEqual({ arrayValue: { values: [{ stringValue: '1.png' }] } });
  expect(saved?.createdAt).toHaveProperty('timestampValue');
  const image = await readStorageObject(`inquiries/${id}/1.png`);
  expect(image?.contentType).toBe('image/png');

  expect(errors).toEqual([]);
});

test('入力に誤りがあると、確認画面に進まずに誤りをまとめて表示する', async ({ page }) => {
  await page.goto('/contact');
  await page.locator('#contact-playerName').fill('ab');
  await page.locator('#contact-body').fill('短い');
  await page.getByRole('button', { name: '入力内容を確認する' }).click();
  const summary = page.getByRole('alert').filter({ hasText: '入力内容を確かめてください' });
  await expect(summary).toBeVisible();
  await expect(summary).toBeFocused();
  await expect(summary).toContainText('お問い合わせの種類を選んでください');
  await expect(summary).toContainText('Minecraft のID');
  await expect(summary).toContainText('10文字以上');
  await expect(summary).toContainText('プライバシーポリシーへの同意');
  await snap(page, '誤りのまとめ');
});

test('ロボット対策の欄に入力があると、送らない（画面上は完了に見せる）', async ({ page }) => {
  await page.goto('/contact?category=question');
  await page.locator('#contact-playerName').fill('Robot_01');
  await page.locator('#contact-body').fill('ロボットが送ったお問い合わせです。十文字以上あります。');
  await page.locator('#field-agreed input[type=checkbox]').check();
  await page.locator('input[name=amemaru_website_url]').fill('https://spam.example/', { force: true });
  await page.getByRole('button', { name: '入力内容を確認する' }).click();
  await page.getByRole('button', { name: '送信する' }).click();
  await page.waitForURL('**/contact/complete');
  const id = (await page.getByText(ID_PATTERN).first().textContent())?.match(ID_PATTERN)?.[0];
  expect(id).toBeTruthy();
  expect(await readFirestoreDoc(`inquiries/${id}`)).toBeNull();
});

test('送信してから60秒は、続けて送れない', async ({ page }) => {
  await page.goto('/contact');
  await page.evaluate(() => window.localStorage.setItem('amemaru:contact:lastSentAt', String(Date.now())));
  await page.reload();
  await page.getByLabel('その他').first().check();
  await page.locator('#contact-playerName').fill('Alex_02');
  await page.locator('#contact-body').fill('続けて送ろうとするお問い合わせです。');
  await page.locator('#field-agreed input[type=checkbox]').check();
  await page.getByRole('button', { name: '入力内容を確認する' }).click();
  await expect(page.getByRole('button', { name: '送信する' })).toBeDisabled();
  await expect(page.getByText(/あと \d+ 秒お待ちください/)).toBeVisible();
});
