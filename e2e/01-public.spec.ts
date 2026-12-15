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

test('奥義：公開日時を過ぎたものは「奥義」と出て、予約中のものは出ない', async ({ page }) => {
  await page.goto('/jobs/knight');
  const revealed = page.getByRole('rowheader', { name: /【ダミー】公開日時を過ぎた奥義/ });
  await expect(revealed).toBeVisible();
  await expect(revealed).toContainText('奥義・アクティブ');
  await expect(page.getByRole('rowheader', { name: /予約中の奥義/ })).toHaveCount(0);
});
