/*
 * 管理画面：ログイン → お知らせ・MODパック・階層の解放・HOME の公開・問い合わせの対応 を、
 * 画面の操作だけで行い、公開ページに反映されることを確かめる。
 * Google ログインは、Auth Emulator のログイン画面で「新しいアカウント」を作って行う。
 */
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { collectErrors, expectAccessible, readFirestoreDoc, registerAdmin, snap, stubYouTube } from './helpers';

test.describe.configure({ mode: 'serial' });

let context: BrowserContext;
let page: Page;
let errors: string[];

/** datetime-local に入れる値（日本時間。今から minutes 分後） */
function jstInput(minutes: number): string {
  return new Date(Date.now() + minutes * 60_000 + 9 * 60 * 60_000).toISOString().slice(0, 16);
}

test.beforeAll(async ({ browser }) => {
  // アクセシビリティの検査（axe）は、newContext で作ったページでないと動かない
  context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await stubYouTube(context);
  page = await context.newPage();
  errors = collectErrors(page);
  // 「公開しますか？」などの確認は、すべて「OK」にする
  page.on('dialog', (dialog) => dialog.accept());
});

test.afterAll(async () => {
  await context.close();
});

test('未登録のアカウントは管理画面に入れず、登録すると入れる', async () => {
  await page.goto('/admin');
  await page.waitForURL('**/admin/login');
  await snap(page, 'ログイン画面');

  const popupPromise = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Google でログイン' }).click();
  const popup = await popupPromise;
  await popup.waitForLoadState();
  await popup.locator('#add-account-button').click();
  await popup.locator('#autogen-button').click();
  await popup.locator('#sign-in').click();

  await expect(page.getByText('管理者として登録されていません')).toBeVisible();
  const uid = (await page.locator('code').first().textContent())?.trim() ?? '';
  expect(uid).not.toBe('');
  await snap(page, '未登録のアカウント');

  // 未登録のままでは、管理画面のほかのページにも入れない
  await page.goto('/admin/inquiries');
  await page.waitForURL('**/admin/login');

  await registerAdmin(uid);
  await page.reload();
  await page.waitForURL(/\/admin$/);
  await expect(page.getByRole('heading', { name: '管理画面', level: 1 })).toBeVisible();
  await snap(page, '管理画面のトップ');
});

test('お知らせを作って公開すると、お知らせの一覧に出る', async () => {
  await page.goto('/admin/new/news');
  await page.getByLabel(/^タイトル/).fill('【E2E】テストのお知らせ');
  await page.getByLabel(/^公開状態/).selectOption('published');
  await page.getByLabel(/^公開日時/).fill(jstInput(-10));
  await page.getByLabel('本文', { exact: true }).fill('E2E テストで作ったお知らせです。');
  await page.getByRole('button', { name: '保存する' }).click();
  await expect(page.getByText('保存しました。')).toBeVisible();
  await snap(page, 'お知らせの編集');

  await page.goto('/news');
  await expect(page.getByText('【E2E】テストのお知らせ')).toBeVisible();
});

test('お知らせを未来の日時で予約すると、その日時までは出ない', async () => {
  await page.goto('/admin/new/news');
  await page.getByLabel(/^タイトル/).fill('【E2E】予約したお知らせ');
  await page.getByLabel(/^公開状態/).selectOption('published');
  await page.getByLabel(/^公開日時/).fill(jstInput(60 * 24));
  await page.getByRole('button', { name: '保存する' }).click();
  await expect(page.getByText('保存しました。')).toBeVisible();

  await page.goto('/news');
  await expect(page.getByText('【E2E】テストのお知らせ')).toBeVisible();
  await expect(page.getByText('【E2E】予約したお知らせ')).toHaveCount(0);
});

test('MODパックの新しい版を登録すると、ダウンロードボタンの行き先が切り替わる', async () => {
  const url = 'https://github.com/ksongjing031-dot/amemaru-lost-connection/releases/download/v9.9.9/AMEMARU-9.9.9.zip';
  await page.goto('/admin/new/modpackVersions');
  await page.getByLabel(/^バージョン/).fill('9.9.9');
  // GitHub Releases 以外の URL は保存できない
  await page.getByLabel(/^ダウンロードURL/).fill('https://example.com/modpack.zip');
  await page.getByLabel(/^公開日/).fill(jstInput(-10));
  await page.getByLabel(/^公開状態/).selectOption('published');
  await page.getByRole('button', { name: '保存する' }).click();
  await expect(page.getByText(/GitHub の Releases のURL/)).toBeVisible();

  await page.getByLabel(/^ダウンロードURL/).fill(url);
  await page.getByRole('button', { name: '保存する' }).click();
  await expect(page.getByText('保存しました。')).toBeVisible();
  await snap(page, 'MODパックの編集');

  await page.goto('/start');
  await expect(page.getByRole('link', { name: /MODパックをダウンロード/ })).toHaveAttribute('href', url);
  await snap(page, 'はじめかた（新しい版）');
});

test('amemaru（MOD本体）の新しい版を登録すると、jar のダウンロードボタンの行き先が切り替わる', async () => {
  const url = 'https://github.com/ksongjing031-dot/amemaru-lost-connection/releases/download/v9.9.9/amemaru-1.20.1-9.9.9.jar';
  await page.goto('/admin/new/modVersions');
  await page.getByLabel(/^バージョン/).fill('9.9.9');
  // MODパックの ZIP や、GitHub の Releases 以外の URL は保存できない
  await page
    .getByLabel(/^ダウンロードURL/)
    .fill('https://github.com/ksongjing031-dot/amemaru-lost-connection/releases/download/v9.9.9/AMEMARU-9.9.9.zip');
  await page.getByLabel(/^公開日/).fill(jstInput(-5));
  await page.getByLabel(/^公開状態/).selectOption('published');
  await page.getByRole('button', { name: '保存する' }).click();
  await expect(page.getByText(/Releases にある jar のURL/)).toBeVisible();

  await page.getByLabel(/^ダウンロードURL/).fill(url);
  await page.getByRole('button', { name: '保存する' }).click();
  await expect(page.getByText('保存しました。')).toBeVisible();
  await snap(page, 'MOD本体の編集');

  // ダウンロード欄とアップデートのしかたの、両方のボタンが新しい版を指す
  await page.goto('/start');
  const buttons = page.getByRole('link', { name: 'amemaru をダウンロード（jar）' });
  await expect(buttons).toHaveCount(2);
  for (const button of await buttons.all()) await expect(button).toHaveAttribute('href', url);
  await expect(page.getByText('amemaru-1.20.1-9.9.9.jar').first()).toBeVisible();
  await snap(page, 'はじめかた（新しい amemaru）');
});

test('階を「今すぐ解放」すると、デプロイなしで攻略情報に出る', async () => {
  // 解放前は、階の詳細が読めない
  await page.goto('/guide/floors/3');
  await expect(page.getByText('見えてはいけない')).toHaveCount(0);

  await page.goto('/admin/floors');
  const row = page.getByRole('row', { name: /^3階/ });
  await row.getByRole('button', { name: '今すぐ解放する' }).click();
  await expect(page.getByText(/3階を「解放済み（今すぐ）」にしました/)).toBeVisible();
  await snap(page, '階層の解放');

  // ボスとギミックも一緒に解放される
  const boss = await readFirestoreDoc('bosses/b3');
  expect(boss?.announced).toEqual({ booleanValue: true });
  expect(boss?.releaseAt).toHaveProperty('timestampValue');

  await page.goto('/guide');
  await page.waitForLoadState('networkidle');
  await snap(page, '攻略情報（3階を解放したあと）');
  await page.goto('/guide/floors/3');
  await page.waitForLoadState('networkidle');
  await expect(page.getByText('読み込めませんでした')).toHaveCount(0);
  await snap(page, '3階の詳細');
});

test('HOME の下書きを公開すると、HOME に反映される', async () => {
  await page.goto('/admin/site/home');
  await page.getByLabel('キャッチコピー', { exact: true }).fill('【E2E】公開したキャッチコピー');
  await page.getByRole('button', { name: '下書きを保存' }).click();
  await expect(page.getByText(/下書きを保存しました/)).toBeVisible();

  // 下書きのままでは HOME は変わらない
  await page.goto('/');
  await expect(page.getByText('【E2E】公開したキャッチコピー')).toHaveCount(0);

  await page.goto('/admin/site/home');
  await expect(page.getByLabel('キャッチコピー', { exact: true })).toHaveValue('【E2E】公開したキャッチコピー');
  await page.getByRole('button', { name: '公開する' }).click();
  await expect(page.getByText(/公開しました/)).toBeVisible();
  await snap(page, 'HOME の編集');

  await page.goto('/');
  await expect(page.getByText('【E2E】公開したキャッチコピー')).toBeVisible();
});

test('問い合わせを開いて、画像を確かめ、対応状況とメモを保存できる', async () => {
  await page.goto('/admin/inquiries');
  const row = page.getByRole('row', { name: /E2E_Player/ });
  await expect(row).toBeVisible();
  await snap(page, '問い合わせの一覧');

  // 絞り込み
  await page.getByRole('button', { name: /^対応中/ }).click();
  await expect(page.getByRole('row', { name: /E2E_Player/ })).toHaveCount(0);
  await page.getByRole('button', { name: /^すべて（/ }).click();

  await page.getByRole('row', { name: /E2E_Player/ }).getByRole('link').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^AML-/);
  const image = page.locator('img[alt^="添付画像"]');
  await expect(image).toBeVisible();
  expect(await image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);

  await page.getByLabel('対応状況').selectOption('in_progress');
  await page.getByLabel(/管理者用メモ/).fill('E2E で確認しました');
  await page.getByRole('button', { name: '保存する' }).click();
  await expect(page.getByText('保存しました。')).toBeVisible();
  await snap(page, '問い合わせの詳細');

  const id = (await page.getByRole('heading', { level: 1 }).textContent())?.trim() ?? '';
  const saved = await readFirestoreDoc(`inquiries/${id}`);
  expect(saved?.status).toEqual({ stringValue: 'in_progress' });
  expect(saved?.adminNote).toEqual({ stringValue: 'E2E で確認しました' });
  expect(saved?.updatedBy).toHaveProperty('stringValue');
});

test('トレーラー動画：YouTube の URL を入れて公開すると HOME に出て、再生を押したときだけプレイヤーを読み込む', async () => {
  await page.goto('/admin/site/home');
  const field = page.getByLabel('トレーラー動画（YouTube の URL）');
  await field.fill('https://example.com/trailer.mp4');
  await page.getByRole('button', { name: '公開する' }).click();
  await expect(page.getByText(/YouTube の動画の URL を入れてください/)).toBeVisible();

  await field.fill('https://youtu.be/dummyTrail1');
  await page.getByRole('button', { name: '公開する' }).click();
  await expect(page.getByText(/公開しました/)).toBeVisible();

  await page.goto('/');
  const play = page.getByRole('button', { name: 'トレーラーを再生する（YouTube）' });
  await expect(play).toBeVisible();
  await expect(page.getByRole('link', { name: 'YouTube で見る' })).toHaveAttribute('href', 'https://www.youtube.com/watch?v=dummyTrail1');
  // 押すまで YouTube のプレイヤーは読み込まない
  await expect(page.locator('iframe[src*="youtube"]')).toHaveCount(0);
  await expectAccessible(page, 'HOME（トレーラー）');
  await snap(page, 'HOME（トレーラー）');
  await play.click();
  await expect(page.locator('iframe[src*="youtube"]')).toHaveAttribute(
    'src',
    'https://www.youtube-nocookie.com/embed/dummyTrail1?autoplay=1&rel=0&playsinline=1',
  );
});

test('奥義の公開：予約した日時までは出ず、今すぐ公開すると出て、下書きに戻すと消える。名前が入った文章は「奥義」に直せる', async () => {
  // ダミーデータ：公開日時を過ぎた奥義は出ていて、予約中の奥義は出ていない
  await page.goto('/jobs/knight');
  await expect(page.getByRole('rowheader', { name: /公開日時を過ぎた奥義/ })).toBeVisible();
  await expect(page.getByRole('rowheader', { name: /予約中の奥義/ })).toHaveCount(0);

  await page.goto('/admin/ultimates');
  await expect(page.getByRole('heading', { name: '奥義の公開', level: 1 })).toBeVisible();
  await expect(page.getByRole('row', { name: /予約中の奥義/ })).toBeVisible();
  // 10日目は、日程設定（1日目 2026-12-24・18:00）から計算する
  await expect(page.getByText('＝ 2027年1月2日 18:00')).toBeVisible();

  // まとめて未来の日時に予約すると、公開日時を過ぎていた奥義も隠れる
  await page.getByLabel('公開日時（日本時間）').fill(jstInput(60 * 24));
  await page.getByRole('button', { name: 'この日時に予約' }).click();
  await expect(page.getByText(/奥義 2件を「.+に公開（予約）」にしました/)).toBeVisible();
  const u2 = await readFirestoreDoc('jobs/knight/skills/u2');
  expect(u2?.status).toEqual({ stringValue: 'scheduled' });
  expect(u2?.publishAt).toHaveProperty('timestampValue');

  // 先に公開している職業の文章（ゲージの説明）に、奥義の名前が入っていると知らせ、「奥義」に直せる
  const warning = page.getByRole('heading', { name: /奥義の名前が入っています/ });
  await expect(warning).toBeVisible();
  await expectAccessible(page, '/admin/ultimates（奥義の名前の警告）', ['color-contrast']);
  await snap(page, '奥義の公開（予約・名前の警告）');
  await page.getByRole('button', { name: '「奥義」に置き換えて保存' }).click();
  await expect(page.getByText(/の文章を直しました/)).toBeVisible();
  await expect(warning).toHaveCount(0);
  const knight = await readFirestoreDoc('jobs/knight');
  expect(JSON.stringify(knight?.gauge)).toContain('【ダミー】ゲージの説明です。奥義で使う。');

  await page.goto('/jobs/knight');
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('rowheader', { name: /奥義/ })).toHaveCount(0);
  await expect(page.getByText('公開日時を過ぎた奥義')).toHaveCount(0);

  // 今すぐ公開する
  await page.goto('/admin/ultimates');
  await page.getByRole('button', { name: '今すぐ公開する' }).click();
  await expect(page.getByText('奥義 2件を「公開（今すぐ）」にしました。')).toBeVisible();
  await snap(page, '奥義の公開（公開したあと）');
  await page.goto('/jobs/knight');
  await expect(page.getByRole('rowheader', { name: /予約中の奥義/ })).toContainText('奥義・アクティブ');
  await expect(page.getByRole('rowheader', { name: /公開日時を過ぎた奥義/ })).toBeVisible();
  await snap(page, '職業の詳細（奥義を公開したあと）');

  // 下書きに戻す
  await page.goto('/admin/ultimates');
  await page.getByRole('button', { name: '下書きに戻す' }).click();
  await expect(page.getByText('奥義 2件を「下書き（公開しない）」にしました。')).toBeVisible();
  const u1 = await readFirestoreDoc('jobs/knight/skills/u1');
  expect(u1?.status).toEqual({ stringValue: 'draft' });
  await page.goto('/jobs/knight');
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('rowheader', { name: /奥義/ })).toHaveCount(0);
});

test('スキルの編集：「公開を予約」には公開日時が要る', async () => {
  await page.goto('/admin/d/jobs/knight/skills/u1');
  await expect(page.getByLabel('奥義', { exact: true })).toBeChecked();
  await page.getByLabel(/^公開状態/).selectOption('scheduled');
  await page.getByLabel(/^公開日時/).fill('');
  await page.getByRole('button', { name: '保存する' }).click();
  await expect(page.getByText('「公開を予約」にするときは、「公開日時」を入れてください。')).toBeVisible();
  await snap(page, 'スキルの編集（公開の予約）');
});

test('管理画面の文字と背景のコントラストが足りている', async () => {
  for (const path of ['/admin', '/admin/inquiries', '/admin/floors', '/admin/ultimates', '/admin/c/news', '/admin/new/news', '/admin/site/home', '/admin/c/jobs', '/admin/c/jobs/knight/skills']) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    await expectAccessible(page, path, ['color-contrast']);
  }
});

test('管理画面の操作中に、エラーが出ていない', () => {
  expect(errors).toEqual([]);
});
