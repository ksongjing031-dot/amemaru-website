/*
 * 奥義の公開（管理画面）で使う、画面に依存しない処理。
 * - 奥義が今サイトに出ているか
 * - 奥義より先に公開される文章に、奥義の名前が入っていないか（入っていれば「奥義」に置き換える）
 */

type Data = Record<string, unknown>;

/** 名前の代わりに入れる言葉 */
export const ULTIMATE_PLACEHOLDER = '奥義';

/** 今サイトに出ているか（公開中、または予約した公開日時を過ぎた） */
export function isVisibleNow(data: Data, now: number): boolean {
  if (data.status === 'published') return true;
  if (data.status === 'scheduled') return data.publishAt instanceof Date && data.publishAt.getTime() <= now;
  return false;
}

/** 公開されるか（公開中か、公開を予約している）。奥義より先に出るかもしれない文章を調べるのに使う */
export function isPublicOrScheduled(data: Data): boolean {
  return data.status === 'published' || data.status === 'scheduled';
}

export interface NameHit {
  /** ドキュメントのパス（jobs/knight など） */
  path: string;
  /** 書き換える項目（いちばん上の項目。gauge など） */
  key: string;
  /** 見つかった場所（gauge.description など） */
  where: string;
  text: string;
  names: string[];
}

/** 文字列の値をすべてたどる（[場所, 文字列]） */
function* strings(value: unknown, where: string): Generator<[string, string]> {
  if (typeof value === 'string') {
    yield [where, value];
  } else if (Array.isArray(value)) {
    for (const [i, item] of value.entries()) yield* strings(item, `${where}.${i}`);
  } else if (value && typeof value === 'object' && !(value instanceof Date)) {
    for (const [k, item] of Object.entries(value)) yield* strings(item, `${where}.${k}`);
  }
}

/** 調べる名前（2文字以上・重複なし） */
function usableNames(names: string[]): string[] {
  return [...new Set(names.map((n) => n.trim()).filter((n) => n.length >= 2))];
}

/** 文章（ドキュメントの文字列の項目すべて）に、名前が入っているところを探す */
export function findNameHits(docs: Array<Data & { path: string }>, names: string[]): NameHit[] {
  const targets = usableNames(names);
  if (targets.length === 0) return [];
  const hits: NameHit[] = [];
  for (const doc of docs) {
    for (const [key, value] of Object.entries(doc)) {
      if (key === 'id' || key === 'path') continue;
      for (const [where, text] of strings(value, key)) {
        const found = targets.filter((name) => text.includes(name));
        if (found.length > 0) hits.push({ path: doc.path, key, where, text, names: found });
      }
    }
  }
  return hits;
}

/** 名前を「奥義」に置き換える（入れ子の中も。長い名前から先に置き換える） */
export function replaceNames(value: unknown, names: string[], replacement = ULTIMATE_PLACEHOLDER): unknown {
  const sorted = usableNames(names).sort((a, b) => b.length - a.length);
  const walk = (v: unknown): unknown => {
    if (typeof v === 'string') return sorted.reduce((text, name) => text.split(name).join(replacement), v);
    if (Array.isArray(v)) return v.map(walk);
    if (v instanceof Date) return v;
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
    return v;
  };
  return walk(value);
}
