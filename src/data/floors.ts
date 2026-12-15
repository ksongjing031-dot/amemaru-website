import { dateOfDay, formatDateTime } from '../lib/date';
import type { Floor, ScheduleContent } from './types';

/**
 * 階の予定日。
 * 1. 個別に上書きした予定日（plannedDate）があればそれ
 * 2. なければ、日程設定の「1日目の日付」から N階 = 1日目 + (N - 1)日 の解放時刻
 * 3. 日程も未定なら null（「近日解放」と表示する）
 * 予定日を過ぎても自動では公開されない（公開は releaseAt で決まる）。
 */
export function plannedDateOf(floor: Pick<Floor, 'number' | 'plannedDate'>, schedule: ScheduleContent | null): Date | null {
  if (floor.plannedDate) return floor.plannedDate;
  if (schedule?.day1Date) {
    try {
      return dateOfDay(schedule.day1Date, floor.number, schedule.floorReleaseTime || '18:00');
    } catch {
      return null;
    }
  }
  return null;
}

/** 予定の表示（例：解放予定：2026年12月24日 18:00 ／ 近日解放） */
export function plannedLabel(date: Date | null): string {
  return date ? `解放予定：${formatDateTime(date)}` : '近日解放';
}

/** 告知用の名前（解放前は ??? にする） */
export function displayNameOf(floor: Pick<Floor, 'displayName'>): string {
  return floor.displayName?.trim() || '???';
}
