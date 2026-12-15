import { describe, expect, it } from 'vitest';
import { displayNameOf, plannedDateOf, plannedLabel } from './floors';
import type { ScheduleContent } from './types';

const schedule: ScheduleContent = {
  day1Date: '2026-12-24',
  floorReleaseTime: '18:00',
  nightEventTime: '21:00',
  finalBattleTime: '20:30',
  epilogueDays: 3,
  timezone: 'Asia/Tokyo',
};

describe('plannedDateOf', () => {
  it('個別の予定日があればそれを使う', () => {
    const date = new Date('2027-01-05T12:00:00+09:00');
    expect(plannedDateOf({ number: 3, plannedDate: date }, schedule)).toBe(date);
  });

  it('なければ日程設定から計算する（9階は元日の18:00）', () => {
    expect(plannedLabel(plannedDateOf({ number: 9, plannedDate: null }, schedule))).toBe(
      '解放予定：2027年1月1日 18:00',
    );
  });

  it('日程が未定なら「近日解放」', () => {
    const date = plannedDateOf({ number: 2, plannedDate: null }, { ...schedule, day1Date: null });
    expect(date).toBeNull();
    expect(plannedLabel(date)).toBe('近日解放');
  });
});

describe('displayNameOf', () => {
  it('名前が空なら ???', () => {
    expect(displayNameOf({ displayName: '' })).toBe('???');
    expect(displayNameOf({})).toBe('???');
    expect(displayNameOf({ displayName: '1階' })).toBe('1階');
  });
});
