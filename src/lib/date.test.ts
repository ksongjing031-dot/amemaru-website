import { describe, expect, it } from 'vitest';
import { dateOfDay, dayNumberOf, formatDate, formatDateTime } from './date';

describe('dateOfDay', () => {
  it('1日目は day1Date の指定時刻（日本時間）', () => {
    expect(formatDateTime(dateOfDay('2026-12-24', 1, '18:00'))).toBe('2026年12月24日 18:00');
  });

  it('年をまたいでも正しく数える（8日目は大晦日、9日目は元日）', () => {
    expect(formatDate(dateOfDay('2026-12-24', 8, '18:00'))).toBe('2026年12月31日');
    expect(formatDate(dateOfDay('2026-12-24', 9, '18:00'))).toBe('2027年1月1日');
  });

  it('20日目は 2027年1月12日、最終決戦は 20:30', () => {
    expect(formatDateTime(dateOfDay('2026-12-24', 20, '18:00'))).toBe('2027年1月12日 18:00');
    expect(formatDateTime(dateOfDay('2026-12-24', 20, '20:30'))).toBe('2027年1月12日 20:30');
  });

  it('おかしな入力はエラーにする', () => {
    expect(() => dateOfDay('2026/12/24', 1, '18:00')).toThrow();
    expect(() => dateOfDay('2026-12-24', 0, '18:00')).toThrow();
    expect(() => dateOfDay('2026-12-24', 1, '6pm')).toThrow();
  });
});

describe('dayNumberOf', () => {
  it('N日目の日時は N日目と数える（10日目は 2027年1月2日）', () => {
    const day10 = dateOfDay('2026-12-24', 10, '18:00');
    expect(formatDateTime(day10)).toBe('2027年1月2日 18:00');
    expect(dayNumberOf('2026-12-24', day10)).toBe(10);
  });

  it('日本時間の日付で数える（0時から次の日）', () => {
    expect(dayNumberOf('2026-12-24', new Date('2027-01-02T00:00:00+09:00'))).toBe(10);
    expect(dayNumberOf('2026-12-24', new Date('2027-01-01T23:59:00+09:00'))).toBe(9);
    expect(dayNumberOf('2026-12-24', new Date('2026-12-23T12:00:00+09:00'))).toBe(0);
  });

  it('おかしな日付はエラーにする', () => {
    expect(() => dayNumberOf('2026/12/24', new Date())).toThrow();
  });
});
