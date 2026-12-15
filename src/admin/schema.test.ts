import { describe, expect, it } from 'vitest';
import { COLLECTIONS, validateSchedule } from './schema';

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
