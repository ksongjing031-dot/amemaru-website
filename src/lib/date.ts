import { TIME_ZONE } from './config';

/*
 * 日付は日本時間で表示する。年末年始をまたぐので、年も必ず付ける。
 */

const dateFormatter = new Intl.DateTimeFormat('ja-JP', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: 'long',
  day: 'numeric',
});

const dateTimeFormatter = new Intl.DateTimeFormat('ja-JP', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** 例：2027年1月1日 */
export function formatDate(date: Date): string {
  return dateFormatter.format(date);
}

/** 例：2026年12月24日 18:00 */
export function formatDateTime(date: Date): string {
  return dateTimeFormatter.format(date);
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * 日程設定から、N日目の日時（日本時間）を求める。
 * @param day1Date 1日目の日付（YYYY-MM-DD）
 * @param day N日目（1から）
 * @param time 時刻（HH:mm）
 */
export function dateOfDay(day1Date: string, day: number, time: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day1Date)) throw new Error(`日付の形が違います: ${day1Date}`);
  if (!/^\d{2}:\d{2}$/.test(time)) throw new Error(`時刻の形が違います: ${time}`);
  if (!Number.isInteger(day) || day < 1) throw new Error(`日数は1以上の整数にしてください: ${day}`);
  // 日本時間には夏時間がないので、24時間ずつ足せばよい
  const start = new Date(`${day1Date}T${time}:00+09:00`);
  return new Date(start.getTime() + (day - 1) * DAY_MS);
}

/**
 * その日時が何日目か（日本時間の日付で数える。1日目より前は 0 以下）。
 * @param day1Date 1日目の日付（YYYY-MM-DD）
 */
export function dayNumberOf(day1Date: string, date: Date): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day1Date)) throw new Error(`日付の形が違います: ${day1Date}`);
  const start = new Date(`${day1Date}T00:00:00+09:00`).getTime();
  return Math.floor((date.getTime() - start) / DAY_MS) + 1;
}
