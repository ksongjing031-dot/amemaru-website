/**
 * 初期データの作成・投入で使う、小さな関数（build-production.mjs・upload-production.mjs から使う）。
 * テスト：scripts/seed/lib.test.mjs
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * 日程設定から、N日目の日時（日本時間）を求める（src/lib/date.ts の dateOfDay と同じ）。
 * @param {string} day1Date 1日目の日付（YYYY-MM-DD）
 * @param {number} day N日目（1から）
 * @param {string} time 時刻（HH:mm）
 */
export function dateOfDay(day1Date, day, time) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day1Date ?? '')) throw new Error(`日付の形が違います: ${day1Date}`);
  if (!/^\d{2}:\d{2}$/.test(time ?? '')) throw new Error(`時刻の形が違います: ${time}`);
  if (!Number.isInteger(day) || day < 1) throw new Error(`日数は1以上の整数にしてください: ${day}`);
  const start = new Date(`${day1Date}T${time}:00+09:00`);
  return new Date(start.getTime() + (day - 1) * DAY_MS);
}

/**
 * 名前を、別の言葉（初期値「奥義」）に置き換える（入れ子の中も。長い名前から先に。2文字未満の名前は使わない）。
 * src/admin/ultimates.ts の replaceNames と同じ。
 */
export function replaceNames(value, names, replacement = '奥義') {
  const sorted = [...new Set(names.map((n) => String(n ?? '').trim()).filter((n) => n.length >= 2))].sort((a, b) => b.length - a.length);
  const walk = (v) => {
    if (typeof v === 'string') return sorted.reduce((text, name) => text.split(name).join(replacement), v);
    if (Array.isArray(v)) return v.map(walk);
    if (v instanceof Date) return v;
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
    return v;
  };
  return walk(value);
}

/**
 * --only の指定に当てはまるか。
 * 「/」で終わるものは、その下すべて（jobs/ → jobs/knight、jobs/knight/skills/s1 …）。
 * 終わらないものは、そのデータだけ（jobs/archer → jobs/archer だけ）。空ならすべて。
 */
export function matchesOnly(path, only) {
  return only.length === 0 || only.some((entry) => (entry.endsWith('/') ? path.startsWith(entry) : path === entry));
}

/**
 * 初期データの中の日時の書き方を、Date にする。
 *   { "$date": "2027-01-02T18:00:00+09:00" } … その日時
 *   { "$day": 10 }                             … 日程設定の10日目の、階層の解放時刻
 * @param {unknown} value
 * @param {() => Promise<{ day1Date?: string | null, floorReleaseTime?: string } | null>} getSchedule
 */
export async function resolveSeedValue(value, getSchedule) {
  if (Array.isArray(value)) return Promise.all(value.map((v) => resolveSeedValue(v, getSchedule)));
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    if (typeof value.$date === 'string') {
      const date = new Date(value.$date);
      if (Number.isNaN(date.getTime())) throw new Error(`$date の形が違います: ${value.$date}`);
      return date;
    }
    if (typeof value.$day === 'number') {
      const schedule = await getSchedule();
      if (!schedule?.day1Date) throw new Error('{ "$day": N } を使うには、日程設定（siteContent/schedule）に1日目の日付が要ります。');
      return dateOfDay(schedule.day1Date, value.$day, schedule.floorReleaseTime || '18:00');
    }
    const entries = await Promise.all(Object.entries(value).map(async ([k, v]) => [k, await resolveSeedValue(v, getSchedule)]));
    return Object.fromEntries(entries);
  }
  return value;
}

/** 比べるための形（日時はミリ秒、キーは並べ替え） */
function normalize(value) {
  if (value instanceof Date) return { $ms: value.getTime() };
  if (value && typeof value === 'object' && typeof value.toMillis === 'function') return { $ms: value.toMillis() };
  if (Array.isArray(value)) return value.map(normalize);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((k) => [k, normalize(value[k])]),
    );
  }
  return value ?? null;
}

/** 同じ値か（Firestore の Timestamp と Date も比べられる） */
export function sameValue(a, b) {
  return JSON.stringify(normalize(a)) === JSON.stringify(normalize(b));
}

/**
 * --fields で書き換える項目のうち、今の値と違うもの（初期データにない項目は書き換えない）
 * @param {Record<string, unknown>} existing 今のデータ
 * @param {Record<string, unknown>} incoming 初期データ
 * @param {string[]} fields
 */
export function changedFields(existing, incoming, fields) {
  return fields.filter((key) => key in incoming && !sameValue(existing[key], incoming[key]));
}
