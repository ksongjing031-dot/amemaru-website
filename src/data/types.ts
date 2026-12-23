/*
 * Firestore のデータの形（「9. Firestore データ設計」に、必要な項目を足したもの）
 * 日時は、読み込んだときに Date に変換している。
 */

export type Status = 'draft' | 'published';

/** 公開を予約できるもの（スキル）：scheduled は、公開日時（publishAt）を過ぎると公開される */
export type SchedulableStatus = Status | 'scheduled';

export interface WithId {
  id: string;
}

export interface Meta {
  createdAt?: Date;
  updatedAt?: Date;
  /** 更新した管理者の UID */
  updatedBy?: string;
}

export interface ImageRef {
  url: string;
  alt?: string;
}

// ---------- お知らせ ----------

export const NEWS_CATEGORIES = [
  { id: 'site', label: 'サイト更新' },
  { id: 'update', label: 'アップデート' },
  { id: 'floor', label: '新階層解放' },
  { id: 'event', label: 'イベント' },
  { id: 'maintenance', label: 'メンテナンス' },
  { id: 'issue', label: '不具合・重要' },
] as const;
export type NewsCategory = (typeof NEWS_CATEGORIES)[number]['id'];

export const NEWS_PRIORITIES = [
  { id: 'normal', label: '通常' },
  { id: 'important', label: '重要' },
  { id: 'urgent', label: '緊急' },
] as const;
export type NewsPriority = (typeof NEWS_PRIORITIES)[number]['id'];

export interface News extends WithId, Meta {
  title: string;
  /** Markdown */
  body: string;
  category: NewsCategory;
  priority: NewsPriority;
  status: Status;
  publishAt: Date;
  pinned: boolean;
}

// ---------- HOME ----------

export interface Feature {
  title: string;
  body: string;
  iconUrl?: string;
  order: number;
}

export interface GlossaryEntry {
  term: string;
  description: string;
}

export interface Character {
  name: string;
  description: string;
  imageUrl?: string;
}

export interface HomeContent extends Meta {
  catchCopy?: string;
  /** Markdown */
  introText?: string;
  features?: Feature[];
  /** Markdown（1日目に分かる範囲だけ） */
  worldStory?: string;
  worldImages?: ImageRef[];
  /** 追加：世界のことば */
  glossary?: GlossaryEntry[];
  /** 追加：主な登場人物（1日目から会える人だけ） */
  characters?: Character[];
  /** 追加：キービジュアルの画像（未登録なら CSS の背景） */
  keyVisualUrl?: string;
  /** 追加：トレーラー動画（YouTube の動画の URL）。空なら HOME に出さない */
  trailerUrl?: string;
}

// ---------- 日程設定 ----------

export interface ScheduleContent extends Meta {
  /** 1日目の日付（YYYY-MM-DD）。未定は null */
  day1Date: string | null;
  floorReleaseTime: string;
  nightEventTime: string;
  finalBattleTime: string;
  epilogueDays: number;
  timezone: string;
}

// ---------- はじめかた ----------

export interface Requirement {
  item: string;
  minimum: string;
  recommended: string;
}

export interface StartStep {
  title: string;
  /** Markdown */
  body: string;
  imageUrl?: string;
  order: number;
}

export interface StartContent extends Meta {
  /** 推奨スペック（表） */
  requirements?: Requirement[];
  recommendedRamGb?: number | null;
  /** 追加：最低限のメモリ */
  minimumRamGb?: number | null;
  /** 追加：メモリの割り当ての注意（Markdown） */
  ramNote?: string;
  serverAddress?: string;
  steps?: StartStep[];
  /** アップデートの手順（amemaru の jar の入れ替え。各手順に画像を1枚置ける） */
  updateSteps?: StartStep[];
  /** アップデートの補足（手順の下に出す。Markdown） */
  updateGuide?: string;
}

export interface ModpackVersion extends WithId, Meta {
  version: string;
  downloadUrl: string;
  /** 表示用（例：約 120 MB） */
  fileSize: string;
  minecraftVersion: string;
  forgeVersion: string;
  /** Markdown */
  changelog: string;
  releasedAt: Date;
  isLatest: boolean;
  status: Status;
}

/** MOD本体（amemaru）の jar。アップデートのときは、遊ぶ人がこれだけを mods フォルダで入れ替える */
export interface ModVersion extends WithId, Meta {
  version: string;
  /** GitHub Releases の jar のURL */
  downloadUrl: string;
  /** 表示用（例：約 135 MB） */
  fileSize: string;
  /** Markdown */
  changelog: string;
  releasedAt: Date;
  isLatest: boolean;
  status: Status;
}

export interface Faq extends WithId, Meta {
  question: string;
  /** Markdown */
  answer: string;
  category?: string;
  order: number;
  status: Status;
}

// ---------- ルール ----------

export interface RuleSection extends WithId, Meta {
  title: string;
  /** Markdown */
  body: string;
  order: number;
  status: Status;
}

export interface PenaltyRow {
  level: string;
  name: string;
  description: string;
}

export interface PenaltiesContent extends Meta {
  rows?: PenaltyRow[];
  /** 追加：表の下の注記（Markdown） */
  note?: string;
}

export interface RulesMetaContent extends Meta {
  lastUpdatedAt?: Date;
}

// ---------- システム ----------

export const SYSTEM_CATEGORIES = [
  { id: 'coop', label: '協力・交流' },
  { id: 'combat', label: '戦闘・攻略' },
  { id: 'growth', label: '成長・装備' },
  { id: 'life', label: '生活・生産' },
  { id: 'other', label: 'その他の独自機能' },
] as const;
export type SystemCategory = (typeof SYSTEM_CATEGORIES)[number]['id'];

export interface GameSystem extends WithId, Meta {
  name: string;
  category: SystemCategory;
  /** 以下はすべて Markdown */
  summary?: string;
  specification?: string;
  usage?: string;
  notes?: string;
  images?: ImageRef[];
  status: Status;
  order: number;
}

// ---------- 職業 ----------

export const JOB_ROLES = [
  { id: 'tank', label: 'タンク' },
  { id: 'dps', label: '火力' },
  { id: 'healer', label: '回復' },
  { id: 'support', label: '支援' },
] as const;
export type JobRole = (typeof JOB_ROLES)[number]['id'];

export interface Job extends WithId, Meta {
  nameJa: string;
  nameEn?: string;
  type: 'combat' | 'craft';
  /** 運営が選ぶロール（複数可） */
  roles?: JobRole[];
  /** 追加：MOD の短い表記（例：範囲魔法） */
  roleLabel?: string;
  iconUrl?: string;
  summary?: string;
  combatStyle?: string;
  strengths?: string[];
  weaknesses?: string[];
  recommendedPlaystyle?: string;
  /** 追加：武器 */
  weapon?: string;
  /** 追加：職業ごとのゲージ */
  gauge?: { name: string; description: string } | null;
  /** 追加：流派（スキルツリー） */
  schools?: Array<{ id: string; name: string; description: string }>;
  /** 生産職：専門分野・工房 */
  specialty?: string;
  workshop?: string;
  /** 上位職の場合の転職元 */
  baseJob?: string | null;
  status: Status;
  order: number;
}

export interface Skill extends WithId, Meta {
  name: string;
  effect: string;
  /** 未登録は null（「準備中」と表示） */
  cooldownSec: number | null;
  conditions?: string;
  order: number;
  status: SchedulableStatus;
  /** status が scheduled のときの公開日時（それまでは Security Rules が読ませない） */
  publishAt?: Date | null;
  /** 奥義（上位職で覚える大技） */
  ultimate?: boolean;
  /** 追加 */
  type?: 'active' | 'passive' | 'awakening';
  school?: string;
  mpCost?: number | null;
  minLevel?: number | null;
  maxRank?: number | null;
  cooldownPerRank?: number | null;
  /** 上位職で開くスキル */
  upper?: boolean;
}

export interface Craftable extends WithId, Meta {
  name: string;
  description?: string;
  materials?: string;
  imageUrl?: string;
  order: number;
  status: Status;
  /** 追加：装備の世代（章） */
  generation?: number;
  slot?: string;
}

// ---------- 階層・ボス・ギミック ----------

export interface Floor extends WithId, Meta {
  number: number;
  announced: boolean;
  /** 表示用の予定日（自動では公開されない） */
  plannedDate: Date | null;
  /** 実際に詳細を公開する日時 */
  releaseAt: Date | null;
  /** 解放予定の段階で見せる名前（空なら ???） */
  displayName?: string;
}

export interface FloorDetail extends WithId, Meta {
  announced: boolean;
  releaseAt: Date | null;
  name: string;
  imageUrl?: string;
  /** Markdown */
  features?: string;
  monsters?: string[];
  /** 変更：推奨レベルは範囲（MOD のデータが範囲のため） */
  recommendedLevel?: { min: number; max: number } | null;
  items?: string[];
  /** 追加 */
  chapter?: number | null;
  chapterTitle?: string;
  bossIds?: string[];
  gimmickIds?: string[];
}

export interface NamedText {
  name: string;
  description: string;
}

export interface Boss extends WithId, Meta {
  floorNumber: number;
  announced: boolean;
  releaseAt: Date | null;
  name: string;
  imageUrl?: string;
  hp?: number | null;
  /** 追加：HP の補足（人数で増えるなど） */
  hpNote?: string;
  /** Markdown */
  basicInfo?: string;
  attackPatterns?: NamedText[];
  specialSkills?: NamedText[];
  /** Markdown */
  tips?: string;
  /** Markdown */
  recommendedParty?: string;
  gimmickIds?: string[];
}

export interface Gimmick extends WithId, Meta {
  floorNumber: number;
  announced: boolean;
  releaseAt: Date | null;
  name: string;
  summary?: string;
  trigger?: string;
  /** 順番どおりに1つずつ開くヒント */
  hints?: string[];
  /** Markdown（ネタバレ） */
  steps?: string;
  /** Markdown（ネタバレ） */
  solution?: string;
  order?: number;
}

// ---------- サイト全体 ----------

export interface SiteSettings extends Meta {
  externalLinks?: Array<{ label: string; url: string }>;
  copyright?: string;
}

export interface PrivacyContent extends Meta {
  /** Markdown */
  body?: string;
}

/** お問い合わせのページの設定 */
export interface ContactContent extends Meta {
  /** フォームの上に出す案内（Markdown） */
  intro?: string;
  /** 「返信先（Discord）」欄の説明 */
  replyToHelp?: string;
  /** 「発生場所」の選択肢に足す場所（解放済みの階と「その他」は自動で入る） */
  extraLocations?: string[];
}
