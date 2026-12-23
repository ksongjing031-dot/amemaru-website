/*
 * 画面から使うデータの読み込み。
 * Security Rules と同じ条件で絞り込んで読む（条件が足りないと、Firestore が読み込みを断るため）。
 */
import { NotVisibleError, getSource, type DocData } from './source';
import type {
  Boss,
  ContactContent,
  Craftable,
  Faq,
  Floor,
  FloorDetail,
  GameSystem,
  Gimmick,
  HomeContent,
  Job,
  ModVersion,
  ModpackVersion,
  News,
  PenaltiesContent,
  PrivacyContent,
  RuleSection,
  RulesMetaContent,
  ScheduleContent,
  SiteSettings,
  Skill,
  StartContent,
} from './types';

const PUBLISHED = { field: 'status', op: '==', value: 'published' } as const;

const byOrder = (a: { order?: number }, b: { order?: number }) => (a.order ?? 0) - (b.order ?? 0);

/** 読めないもの（未公開・未解放）は null にする */
async function getVisibleDoc<T>(path: string): Promise<T | null> {
  try {
    const source = await getSource();
    return (await source.getDoc(path)) as T | null;
  } catch (error) {
    if (error instanceof NotVisibleError) return null;
    throw error;
  }
}

async function queryPublished<T>(collectionPath: string): Promise<T[]> {
  const source = await getSource();
  return (await source.query(collectionPath, [PUBLISHED])) as unknown as T[];
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * status で絞り込み、さらに公開日時（publishAt）が今より前のものだけを読む。
 * 端末の時計が進んでいると Firestore が読み込みを断ることがあるので、少し前の時刻で絞り込み、
 * それでも断られたら1日前の時刻で読み直す。
 */
async function queryDue(collectionPath: string, status: string): Promise<DocData[]> {
  const source = await getSource();
  const load = (offsetMs: number) =>
    source.query(collectionPath, [
      { field: 'status', op: '==', value: status },
      { field: 'publishAt', op: '<=', value: new Date(Date.now() - offsetMs) },
    ]);
  try {
    return await load(60_000);
  } catch (error) {
    if (!(error instanceof NotVisibleError)) throw error;
    return load(DAY_MS);
  }
}

// ---------- 1ページ1ドキュメント ----------

export type SiteContentName = 'home' | 'start' | 'schedule' | 'penalties' | 'rulesMeta' | 'site' | 'privacy' | 'contact';

interface SiteContentMap {
  home: HomeContent;
  start: StartContent;
  schedule: ScheduleContent;
  penalties: PenaltiesContent;
  rulesMeta: RulesMetaContent;
  site: SiteSettings;
  privacy: PrivacyContent;
  contact: ContactContent;
}

export function getSiteContent<K extends SiteContentName>(name: K): Promise<SiteContentMap[K] | null> {
  return getVisibleDoc<SiteContentMap[K]>(`siteContent/${name}`);
}

// ---------- お知らせ ----------

/** 公開中のお知らせ（ピン留めを先頭に、新しい順）。公開日時を未来に予約したものは入らない */
export async function getPublishedNews(): Promise<News[]> {
  const docs = await queryDue('news', 'published');
  return (docs as unknown as News[]).sort(
    (a, b) => Number(b.pinned) - Number(a.pinned) || b.publishAt.getTime() - a.publishAt.getTime(),
  );
}

export function getNews(id: string): Promise<News | null> {
  return getVisibleDoc<News>(`news/${id}`);
}

// ---------- はじめかた ----------

export async function getModpackVersions(): Promise<ModpackVersion[]> {
  const versions = await queryPublished<ModpackVersion>('modpackVersions');
  return versions.sort((a, b) => b.releasedAt.getTime() - a.releasedAt.getTime());
}

/** MOD本体（amemaru）の jar。新しい順 */
export async function getModVersions(): Promise<ModVersion[]> {
  const versions = await queryPublished<ModVersion>('modVersions');
  return versions.sort((a, b) => b.releasedAt.getTime() - a.releasedAt.getTime());
}

/** 最新版（isLatest のもの。なければいちばん新しいもの）。新しい順に並べた一覧を渡す */
export function pickLatest<T extends { isLatest: boolean }>(versions: T[]): T | null {
  return versions.find((v) => v.isLatest) ?? versions[0] ?? null;
}


/** jar のURLからファイル名を取り出す（例：amemaru-1.20.1-0.3.0.jar）。取り出せなければ null */
export function jarFileName(url: string): string | null {
  const last = url.split(/[?#]/)[0].split('/').pop() ?? '';
  let name = last;
  try {
    name = decodeURIComponent(last);
  } catch {
    // そのまま使う
  }
  return /\.jar$/i.test(name) ? name : null;
}

export async function getFaqs(): Promise<Faq[]> {
  return (await queryPublished<Faq>('faqs')).sort(byOrder);
}

// ---------- ルール ----------

export async function getRuleSections(): Promise<RuleSection[]> {
  return (await queryPublished<RuleSection>('ruleSections')).sort(byOrder);
}

// ---------- システム ----------

export async function getSystems(): Promise<GameSystem[]> {
  return (await queryPublished<GameSystem>('systems')).sort(byOrder);
}

export function getSystem(slug: string): Promise<GameSystem | null> {
  return getVisibleDoc<GameSystem>(`systems/${slug}`);
}

// ---------- 職業 ----------

export async function getJobs(): Promise<Job[]> {
  return (await queryPublished<Job>('jobs')).sort(byOrder);
}

export function getJob(slug: string): Promise<Job | null> {
  return getVisibleDoc<Job>(`jobs/${slug}`);
}

/** 公開中のスキルと、公開を予約して公開日時を過ぎたもの（奥義など） */
export async function getSkills(jobSlug: string): Promise<Skill[]> {
  const path = `jobs/${jobSlug}/skills`;
  const [published, due] = await Promise.all([
    queryPublished<Skill>(path),
    queryDue(path, 'scheduled').catch((error: unknown) => {
      // 予約のものが読めなくても（インデックスの準備中など）、公開済みのスキルは出す
      console.warn('公開を予約したスキルを読み込めませんでした。', error);
      return [];
    }),
  ]);
  return [...published, ...(due as unknown as Skill[])].sort(byOrder);
}

export async function getCraftables(jobSlug: string): Promise<Craftable[]> {
  return (await queryPublished<Craftable>(`jobs/${jobSlug}/craftables`)).sort(byOrder);
}

// ---------- 階層・ボス・ギミック ----------

/** 告知済みの階（解放予定と解放済み） */
export async function getAnnouncedFloors(): Promise<Floor[]> {
  const source = await getSource();
  const floors = (await source.query('floors', [{ field: 'announced', op: '==', value: true }])) as unknown as Floor[];
  return floors.sort((a, b) => a.number - b.number);
}

/** 解放済みか（公開日時を過ぎたか）。実際に読めるかは Security Rules が決める */
export function isFloorReleased(floor: Pick<Floor, 'announced' | 'releaseAt'>, now = new Date()): boolean {
  return floor.announced && floor.releaseAt !== null && floor.releaseAt.getTime() <= now.getTime();
}

export function getFloorDetail(floorNumber: number | string): Promise<FloorDetail | null> {
  return getVisibleDoc<FloorDetail>(`floorDetails/${floorNumber}`);
}

export function getBoss(id: string): Promise<Boss | null> {
  return getVisibleDoc<Boss>(`bosses/${id}`);
}

export function getGimmick(id: string): Promise<Gimmick | null> {
  return getVisibleDoc<Gimmick>(`gimmicks/${id}`);
}

/** 解放済みの階の詳細をまとめて読む（読めなかった階は省く） */
export async function getReleasedFloorDetails(floors: Floor[]): Promise<Map<number, FloorDetail>> {
  const released = floors.filter((floor) => isFloorReleased(floor));
  const details = await Promise.all(released.map((floor) => getFloorDetail(floor.number)));
  const map = new Map<number, FloorDetail>();
  released.forEach((floor, i) => {
    const detail = details[i];
    if (detail) map.set(floor.number, detail);
  });
  return map;
}
