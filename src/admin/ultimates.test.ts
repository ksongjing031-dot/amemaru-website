import { describe, expect, it } from 'vitest';
import { findNameHits, isPublicOrScheduled, isVisibleNow, replaceNames } from './ultimates';

const NOW = new Date('2026-12-24T18:00:00+09:00').getTime();
const past = new Date(NOW - 60_000);
const future = new Date(NOW + 60_000);

describe('isVisibleNow', () => {
  it('公開中は出ている', () => {
    expect(isVisibleNow({ status: 'published' }, NOW)).toBe(true);
  });

  it('予約は、公開日時を過ぎたら出る', () => {
    expect(isVisibleNow({ status: 'scheduled', publishAt: past }, NOW)).toBe(true);
    expect(isVisibleNow({ status: 'scheduled', publishAt: future }, NOW)).toBe(false);
    expect(isVisibleNow({ status: 'scheduled', publishAt: null }, NOW)).toBe(false);
  });

  it('下書きは、公開日時があっても出ない', () => {
    expect(isVisibleNow({ status: 'draft', publishAt: past }, NOW)).toBe(false);
  });
});

describe('isPublicOrScheduled', () => {
  it('公開中と予約は対象、下書きは対象外', () => {
    expect(isPublicOrScheduled({ status: 'published' })).toBe(true);
    expect(isPublicOrScheduled({ status: 'scheduled' })).toBe(true);
    expect(isPublicOrScheduled({ status: 'draft' })).toBe(false);
  });
});

describe('findNameHits', () => {
  const docs = [
    {
      path: 'jobs/a',
      id: 'a',
      nameJa: '職業A',
      gauge: { name: 'ゲージ', description: '技1・技2・秘密の大技で使う。' },
      strengths: ['ふつう', '秘密の大技が強い'],
      updatedAt: past,
    },
    { path: 'jobs/b', id: 'b', nameJa: '職業B', summary: '関係のない文章。' },
  ];

  it('入れ子の中まで探し、場所と書き換える項目を返す', () => {
    expect(findNameHits(docs, ['秘密の大技'])).toEqual([
      { path: 'jobs/a', key: 'gauge', where: 'gauge.description', text: '技1・技2・秘密の大技で使う。', names: ['秘密の大技'] },
      { path: 'jobs/a', key: 'strengths', where: 'strengths.1', text: '秘密の大技が強い', names: ['秘密の大技'] },
    ]);
  });

  it('1文字の名前や空の名前では探さない（ふつうの文字まで引っかかるため）', () => {
    expect(findNameHits(docs, ['技', ''])).toEqual([]);
  });
});

describe('replaceNames', () => {
  it('名前を「奥義」に置き換える（入れ子・配列の中も）', () => {
    expect(replaceNames({ name: 'ゲージ', description: '技1・秘密の大技で使う。' }, ['秘密の大技'])).toEqual({
      name: 'ゲージ',
      description: '技1・奥義で使う。',
    });
    expect(replaceNames(['秘密の大技と、もう一つの技'], ['秘密の大技', 'もう一つの技'])).toEqual(['奥義と、奥義']);
  });

  it('長い名前から先に置き換える（短い名前を含む名前が崩れない）', () => {
    expect(replaceNames('星の雨と星', ['星の雨', '星の'])).toBe('奥義と星');
  });

  it('日時や数値はそのまま', () => {
    expect(replaceNames({ at: past, n: 1 }, ['秘密'])).toEqual({ at: past, n: 1 });
  });
});
