/*
 * 公開ページ：エラーなく表示されること、未公開・未解放のデータが通信にも出ないこと、
 * スマートフォンの幅で横にはみ出さないこと。
 * ダミーデータ（seed/dummy/data.json）では、見せてはいけないデータに「見えてはいけない」と書いてある。
 */
import { expect, test } from '@playwright/test';
import { collectErrors, expectAccessible, expectNoHorizontalOverflow, snap } from './helpers';

const PAGES: Array<[path: string, name: string]> = [
  ['/', 'HOME'],
  ['/start', 'はじめかた'],
  ['/news', 'お知らせの一覧'],
  ['/news/important', 'お知らせの詳細'],
  ['/news/draft', '下書きのお知らせ（表示されない）'],
  ['/rules', 'ルール'],
  ['/system', 'システムの一覧'],
  ['/system/party', 'システムの詳細'],
  ['/jobs', '職業の一覧'],
  ['/jobs/knight', '職業の詳細'],
  ['/jobs/knight-upper', '下書きの職業（表示されない）'],
  ['/guide', '攻略情報'],
  ['/guide/floors/1', '解放済みの階'],
  ['/guide/floors/3', '解放予定の階（詳細は表示されない）'],
  ['/guide/floors/5', '未告知の階（表示されない）'],
  ['/guide/bosses/b1', '解放済みのボス'],
  ['/guide/bosses/b3', '解放前のボス（表示されない）'],
  ['/contact', 'お問い合わせ'],
  ['/privacy', 'プライバシーポリシー'],
  ['/no-such-page', '404'],
];

for (const [width, label] of [
  [1280, 'PC'],
  [375, 'スマートフォン'],
] as const) {
  test(`公開ページ（${label}）：エラーなく表示され、見せてはいけないデータは通信にも出ない。アクセシビリティの問題がない`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const errors = collectErrors(page);
    const leaks: string[] = [];
    const checks: Array<Promise<void>> = [];
    page.on('response', (response) => {
      if (!response.url().startsWith('http://127.0.0.1:8080/')) return;
      checks.push(
        response.text().then(
          (body) => {
            if (body.includes('見えてはいけない')) leaks.push(response.url());
          },
          () => undefined,
        ),
      );
    });

    for (const [path, name] of PAGES) {
      await test.step(name, async () => {
        await page.goto(path);
        await page.waitForLoadState('networkidle');
        await expect(page.locator('main')).toBeVisible();
        expect(errors, `${path} でエラーが出ています`).toEqual([]);
        await expect(page.getByText('読み込めませんでした')).toHaveCount(0);
        await expect(page.getByText('見えてはいけない')).toHaveCount(0);
        await expectNoHorizontalOverflow(page);
        await expectAccessible(page, `${label} ${path}`);
        await snap(page, `${label} ${name}（${path}）`);
      });
    }

    await Promise.all(checks);
    expect(leaks, '見せてはいけないデータが通信に出ています').toEqual([]);
    expect(errors).toEqual([]);
  });
}

test('公開されたMODパックの最新版へのダウンロードボタンがある', async ({ page }) => {
  await page.goto('/start');
  const button = page.getByRole('link', { name: /MODパックをダウンロード/ });
  await expect(button).toBeVisible();
  await expect(button).toHaveAttribute('href', /^https:\/\/github\.com\//);
});

test('アップデート用の amemaru（jar）は公開中の最新版へリンクし、入れ替えの手順が画像つきで出る', async ({ page }) => {
  await page.goto('/start');
  const buttons = page.getByRole('link', { name: 'amemaru をダウンロード（jar）' });
  await expect(buttons).toHaveCount(2);
  for (const button of await buttons.all()) {
    await expect(button).toHaveAttribute('href', /\/releases\/download\/v0\.3\.1\/amemaru-1\.20\.1-0\.3\.1\.jar$/);
  }
  await expect(page.getByText('amemaru-1.20.1-0.3.1.jar').first()).toBeVisible();
  // MODパックを作ったあとに amemaru が新しくなっているので、取り込んだあとの入れ替えを案内する
  await expect(page.getByText(/このMODパックのあとに、新しい amemaru（ver\. 0\.3\.1）が出ています/)).toBeVisible();

  const update = page.locator('#update');
  await expect(update.getByRole('heading', { name: '【ダミー】amemaru を入れ替える' })).toBeVisible();
  const shot = update.getByRole('img', { name: '【ダミー】右クリックして「フォルダを開く」の画面' });
  await expect(shot).toHaveAttribute('src', '/images/start/update-2.webp');
  const image = await page.request.get('/images/start/update-2.webp');
  expect(image.ok()).toBe(true);
  expect(image.headers()['content-type']).toContain('image/webp');
});

test('奥義：公開日時を過ぎたものは「奥義」と出て、予約中のものは出ない', async ({ page }) => {
  await page.goto('/jobs/knight');
  const revealed = page.getByRole('rowheader', { name: /【ダミー】公開日時を過ぎた奥義/ });
  await expect(revealed).toBeVisible();
  await expect(revealed).toContainText('奥義・アクティブ');
  await expect(page.getByRole('rowheader', { name: /予約中の奥義/ })).toHaveCount(0);
});
