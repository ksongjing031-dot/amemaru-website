import { describe, expect, it } from 'vitest';
import { COLLECTIONS, SITE_CONTENTS, validateJarReleaseUrl, validateReleaseUrl, validateSchedule, validateTrailerUrl } from './schema';

const NOW = new Date('2026-12-24T18:00:00+09:00').getTime();

describe('validateSchedule（スキルの公開の予約）', () => {
  it('「公開を予約」には公開日時が要る', () => {
    expect(validateSchedule({ status: 'scheduled', publishAt: null }, NOW)).toHaveLength(1);
    expect(validateSchedule({ status: 'scheduled', publishAt: new Date(NOW + 60_000) }, NOW)).toEqual([]);
  });

  it('「公開」で公開日時が未来なのは、予約のつもりの間違いなので止める', () => {
    expect(validateSchedule({ status: 'published', publishAt: new Date(NOW + 60_000) }, NOW)).toHaveLength(1);
    expect(validateSchedule({ status: 'published', publishAt: new Date(NOW - 60_000) }, NOW)).toEqual([]);
    expect(validateSchedule({ status: 'published' }, NOW)).toEqual([]);
  });

  it('下書きは日時があってもよい', () => {
    expect(validateSchedule({ status: 'draft', publishAt: new Date(NOW + 60_000) }, NOW)).toEqual([]);
  });

  it('スキルの編集画面で使われる', () => {
    expect(COLLECTIONS.skills.validateDoc?.({ status: 'scheduled' })).toHaveLength(1);
    const status = COLLECTIONS.skills.fields.find((f) => f.key === 'status');
    expect(status?.options?.map((o) => o.value)).toEqual(['draft', 'published', 'scheduled']);
  });
});

describe('validateTrailerUrl（HOME のトレーラー動画）', () => {
  it('YouTube の動画の URL だけを受け付ける', () => {
    expect(validateTrailerUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBeNull();
    expect(validateTrailerUrl('https://youtu.be/dQw4w9WgXcQ')).toBeNull();
    expect(validateTrailerUrl('https://example.com/trailer.mp4')).toMatch(/YouTube の動画の URL/);
    expect(validateTrailerUrl('https://www.youtube.com/@amemaru')).toMatch(/YouTube の動画の URL/);
  });

  it('HOME の編集画面で使われる', () => {
    const field = SITE_CONTENTS.home.fields.find((f) => f.key === 'trailerUrl');
    expect(field?.type).toBe('url');
    expect(field?.validate).toBe(validateTrailerUrl);
  });
});

describe('validateJarReleaseUrl（MOD本体の jar）', () => {
  const base = 'https://github.com/ksongjing031-dot/amemaru-lost-connection/releases';

  it('GitHub の Releases の jar への直接のリンクだけを受け付ける', () => {
    expect(validateJarReleaseUrl(`${base}/download/v0.3.1/amemaru-1.20.1-0.3.1.jar`)).toBeNull();
    expect(validateJarReleaseUrl(`${base}/latest/download/amemaru-1.20.1-0.3.1.jar`)).toBeNull();
  });

  it('ZIP・Releases のページ・ほかのサイトは受け付けない', () => {
    expect(validateJarReleaseUrl(`${base}/download/v0.3.1/AMEMARU.zip`)).toMatch(/jar のURL/);
    expect(validateJarReleaseUrl(`${base}/tag/v0.3.1`)).toMatch(/jar のURL/);
    expect(validateJarReleaseUrl('https://example.com/amemaru-1.20.1-0.3.1.jar')).toMatch(/jar のURL/);
    expect(validateJarReleaseUrl('http://github.com/a/b/releases/download/v1/amemaru.jar')).toMatch(/jar のURL/);
    expect(validateJarReleaseUrl('')).toMatch(/jar のURL/);
  });

  it('MODパックの ZIP の確認は、jar を受け付けない（取り違えを防ぐ）', () => {
    expect(validateReleaseUrl(`${base}/download/v0.3.1/amemaru-1.20.1-0.3.1.jar`)).toMatch(/Releases のURL/);
  });

  it('MOD本体の編集画面で使われ、最新版の切り替えができる', () => {
    const def = COLLECTIONS.modVersions;
    expect(def.fields.find((f) => f.key === 'downloadUrl')?.validate).toBe(validateJarReleaseUrl);
    expect(def.fields.find((f) => f.key === 'isLatest')?.type).toBe('checkbox');
    expect(def.defaults).toMatchObject({ status: 'draft', isLatest: true });
  });

  it('はじめかたの編集画面に、アップデートの手順（画像つき）がある', () => {
    const field = SITE_CONTENTS.start.fields.find((f) => f.key === 'updateSteps');
    expect(field?.type).toBe('objects');
    expect(field?.fields?.map((f) => f.key)).toEqual(['title', 'body', 'imageUrl', 'order']);
  });
});
