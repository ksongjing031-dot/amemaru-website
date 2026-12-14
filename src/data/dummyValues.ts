/*
 * ダミーデータの日時の書き方（seed/dummy/data.json）
 *   { "$date": "2026-12-24T18:00:00+09:00" }  … その日時
 *   { "$rel": "-2d" } / { "$rel": "+3h" }      … 今からの相対（d=日、h=時間、m=分）
 * 画面の確認用（mock）と、Emulator へのダミーデータ投入（scripts/seed-dummy.mjs）で同じ書き方を使う。
 */

const UNIT_MS: Record<string, number> = { d: 86_400_000, h: 3_600_000, m: 60_000 };

export function resolveDummyValue(value: unknown, now: number = Date.now()): unknown {
  if (Array.isArray(value)) return value.map((v) => resolveDummyValue(v, now));
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    if (typeof record.$date === 'string') return new Date(record.$date);
    if (typeof record.$rel === 'string') {
      const match = /^([+-]?\d+(?:\.\d+)?)([dhm])$/.exec(record.$rel);
      if (!match) throw new Error(`$rel の形が違います: ${record.$rel}`);
      return new Date(now + Number(match[1]) * UNIT_MS[match[2]]);
    }
    return Object.fromEntries(Object.entries(record).map(([k, v]) => [k, resolveDummyValue(v, now)]));
  }
  return value;
}
