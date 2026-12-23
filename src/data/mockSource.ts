/*
 * 画面の確認用のデータの読み込み口（`vite --mode mock` のときだけ使う）。
 * seed/dummy/data.json を読み、Security Rules と同じ条件で見えるものだけを返す。
 */
import dummy from '../../seed/dummy/data.json';
import { resolveDummyValue } from './dummyValues';
import { NotVisibleError, type DataSource, type DocData, type Filter } from './source';

type Data = Record<string, unknown>;

const docs = new Map<string, Data>(
  Object.entries(dummy as Record<string, unknown>).map(([path, data]) => [path, resolveDummyValue(data) as Data]),
);

const before = (value: unknown, now: Date) => value instanceof Date && value.getTime() <= now.getTime();

/** firestore.rules の読み取り条件を、ここでもまねる */
function isVisible(path: string, data: Data): boolean {
  const now = new Date();
  const top = path.split('/')[0];
  switch (top) {
    case 'siteContent':
      return true;
    case 'news':
      return data.status === 'published' && before(data.publishAt, now);
    case 'jobs':
      // スキル（jobs/{slug}/skills/{id}）は、公開を予約したものも公開日時を過ぎれば見える
      if (path.split('/')[2] === 'skills' && data.status === 'scheduled') return before(data.publishAt, now);
      return data.status === 'published';
    case 'ruleSections':
    case 'systems':
    case 'faqs':
    case 'modpackVersions':
    case 'modVersions':
      return data.status === 'published';
    case 'floors':
      return data.announced === true;
    case 'floorDetails':
    case 'bosses':
    case 'gimmicks':
      return data.announced === true && before(data.releaseAt, now);
    default:
      return false;
  }
}

function matches(data: Data, filter: Filter): boolean {
  const value = data[filter.field];
  if (filter.op === '==') return value === filter.value;
  if (value instanceof Date && filter.value instanceof Date) return value.getTime() <= filter.value.getTime();
  return typeof value === 'number' && typeof filter.value === 'number' && value <= filter.value;
}

const wait = () => new Promise((resolve) => setTimeout(resolve, 150));

export function createMockSource(): DataSource {
  return {
    async getDoc(path) {
      await wait();
      const data = docs.get(path);
      if (!data) return null;
      if (!isVisible(path, data)) throw new NotVisibleError(path);
      return { ...data, id: path.split('/').pop() ?? path } as DocData;
    },

    async query(collectionPath, filters) {
      await wait();
      const depth = collectionPath.split('/').length + 1;
      const result: DocData[] = [];
      for (const [path, data] of docs) {
        if (!path.startsWith(`${collectionPath}/`) || path.split('/').length !== depth) continue;
        if (!isVisible(path, data)) continue;
        if (!filters.every((f) => matches(data, f))) continue;
        result.push({ ...data, id: path.split('/').pop() ?? path } as DocData);
      }
      return result;
    },
  };
}
