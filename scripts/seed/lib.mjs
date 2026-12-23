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

/** ボスの合図のうち、技ではなく状態を知らせるもの（よろめいた・無防備になった など）。特殊スキルには載せない */
export const BOSS_STATE_CASTS = new Set(['stagger', 'staggered', 'open', 'kneel', 'falter', 'broken']);

/**
 * ボスの合図（ja_jp.json の cast.amemaru.<ボス>.<key>）を、特殊スキルとして載せてよいか。
 * - 「みんなで受ける一撃」（share）は、敵の定義に raid: true のあるボスだけが使う（MOD の 11月25日の決定）。
 *   ほかのボスの lang に残っている文は、もう使われていない
 * - よろめいた・無防備になった などは、技ではなく状態の合図なので載せない
 * @param {string} key
 * @param {{ raid?: boolean } | undefined} enemy
 */
export function isListedSpecialCast(key, enemy) {
  if (BOSS_STATE_CASTS.has(key)) return false;
  if (key === 'share' && enemy?.raid !== true) return false;
  return true;
}

/**
 * ボスのHPと、その補足の文。MOD のボスの部屋と同じ計算にする：
 * 敵の基準のHP × 人数の補正 × HPの倍率（サーバーの設定 enemyHpMultiplier × bossHpMultiplier）。
 * 人数の補正は 1 + hp_per_extra_player × (max(人数, hp_min_players) − 1)。
 * @param {object} p
 * @param {number | undefined} p.baseHp 敵の定義の stats.hp
 * @param {number | undefined} p.perExtra 階の boss_room.hp_per_extra_player
 * @param {number} [p.minPlayers] 階の boss_room.hp_min_players（これより少なくても、この人数ぶん）
 * @param {number} [p.groupSize] 何人で1人ぶんと数えるか（19階の四門の番人は4。ほかは1）
 * @param {number} [p.multiplier] HPの倍率
 * @param {number | null} [p.examplePlayers] 例に出す人数（階の boss_room.max_players）
 * @returns {{ hp: number | null, note: string }}
 */
export function bossHpInfo({ baseHp, perExtra, minPlayers = 1, groupSize = 1, multiplier = 1, examplePlayers = null }) {
  if (typeof baseHp !== 'number') return { hp: null, note: '' };
  if (typeof perExtra !== 'number') return { hp: Math.round(baseHp * multiplier), note: '' };
  const min = Math.max(1, Math.floor(minPlayers));
  const size = Math.max(1, Math.floor(groupSize));
  const hpFor = (players) => Math.round(baseHp * (1 + perExtra * (Math.max(Math.ceil(players / size), min) - 1)) * multiplier);
  const step = Math.round(baseHp * perExtra * multiplier);
  const fmt = (value) => value.toLocaleString('ja-JP');
  const same = min * size; // この人数までは、HPが同じ
  const head = same <= 1 ? '1人のときの値' : `1〜${same}人のときの値（ひとりでも${same}人ぶん）`;
  const unit = size === 1 ? '1人' : `${size}人`;
  let note = `${head}。${same + 1}人目からは${unit}増えるごとに ${fmt(step)} ずつ増えます`;
  if (Number.isInteger(examplePlayers) && examplePlayers > same) note += `（${examplePlayers}人なら ${fmt(hpFor(examplePlayers))}）`;
  return { hp: hpFor(1), note };
}
