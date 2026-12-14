import { describe, expect, it } from 'vitest';
import { dateOfDay, formatDate, formatDateTime } from './date';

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
