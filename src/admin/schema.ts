/*
 * 管理画面の入力欄の定義。コレクションごとに、どの項目をどう入力するかを決める。
 * ここに項目を足せば、一覧・編集画面に自動で出る。
 */
import { JOB_ROLES, NEWS_CATEGORIES, NEWS_PRIORITIES, SYSTEM_CATEGORIES } from '../data/types';
import { youTubeIdFrom } from '../lib/youtube';

export type FieldType =
  | 'text'
  | 'textarea'
  | 'markdown'
  | 'number'
  | 'select'
  | 'multiselect'
  | 'checkbox'
  | 'datetime'
  | 'date'
  | 'time'
  | 'url'
  | 'image'
  | 'strings'
  | 'objects'
  | 'object';

export interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  options?: ReadonlyArray<{ value: string; label: string }>;
  /** objects / object の中の項目 */
  fields?: FieldDef[];
  required?: boolean;
  help?: string;
  /** 数値を空にできる（空なら null） */
  nullable?: boolean;
  validate?: (value: unknown) => string | null;
  readOnly?: boolean;
}

export interface CollectionDef {
  title: string;
  /** 一覧で名前として出す項目 */
  titleField: string;
  /** ID の決め方：auto は自動、slug は英数字で入力 */
  idMode: 'auto' | 'slug';
  fields: FieldDef[];
  defaults: Record<string, unknown>;
  sort?: (a: Record<string, unknown>, b: Record<string, unknown>) => number;
  /** 公開・下書きの切り替えがあるか */
  hasStatus: boolean;
  help?: string;
  /** 項目どうしの組み合わせの確認。問題があれば、その文を返す */
  validateDoc?: (data: Record<string, unknown>) => string[];
}

const STATUS: FieldDef = {
  key: 'status',
  label: '公開状態',
  type: 'select',
  options: [
    { value: 'draft', label: '下書き（公開しない）' },
    { value: 'published', label: '公開' },
  ],
  required: true,
};

/** スキルの公開状態（公開の予約ができる） */
const SKILL_STATUS: FieldDef = {
  key: 'status',
  label: '公開状態',
  type: 'select',
  options: [
    { value: 'draft', label: '下書き（公開しない）' },
    { value: 'published', label: '公開' },
    { value: 'scheduled', label: '公開を予約（公開日時になったら自動で公開）' },
  ],
  required: true,
};

/** 「公開を予約」と公開日時の組み合わせの確認 */
export function validateSchedule(data: Record<string, unknown>, now = Date.now()): string[] {
  const at = data.publishAt instanceof Date ? data.publishAt : null;
  if (data.status === 'scheduled' && !at) return ['「公開を予約」にするときは、「公開日時」を入れてください。'];
  if (data.status === 'published' && at && at.getTime() > now) {
    return ['「公開」はすぐに公開されます。日時を決めて公開するときは「公開を予約」にしてください（または「公開日時」を空にしてください）。'];
  }
  return [];
}

const ORDER: FieldDef = { key: 'order', label: '並び順（小さいほど上）', type: 'number' };

const toOptions = (list: ReadonlyArray<{ id: string; label: string }>) => list.map((x) => ({ value: x.id, label: x.label }));

const byOrder = (a: Record<string, unknown>, b: Record<string, unknown>) => Number(a.order ?? 0) - Number(b.order ?? 0);
const byDateDesc = (key: string) => (a: Record<string, unknown>, b: Record<string, unknown>) =>
  (b[key] instanceof Date ? (b[key] as Date).getTime() : 0) - (a[key] instanceof Date ? (a[key] as Date).getTime() : 0);

/** トレーラー動画は YouTube の動画の URL だけ */
export function validateTrailerUrl(value: unknown): string | null {
  if (typeof value === 'string' && youTubeIdFrom(value)) return null;
  return 'YouTube の動画の URL を入れてください（例：https://www.youtube.com/watch?v=… や https://youtu.be/…）。';
}

/** GitHub Releases のURLか（MODパックの ZIP） */
export function validateReleaseUrl(value: unknown): string | null {
  const url = String(value ?? '');
  const ok = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/releases\/(download\/[^/\s]+\/[^/\s]+\.zip|tag\/[^/\s]+|latest(\/download\/[^/\s]+\.zip)?)$/.test(
    url,
  );
  return ok ? null : 'GitHub の Releases のURL（https://github.com/…/releases/download/…/〇〇.zip）を入れてください。';
}

/** GitHub Releases の jar のURLか（MOD本体）。ボタンからそのままダウンロードできるよう、jar への直接のリンクだけを受け付ける */
export function validateJarReleaseUrl(value: unknown): string | null {
  const url = String(value ?? '');
  const ok = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/releases\/(download\/[^/\s]+|latest\/download)\/[^/\s]+\.jar$/.test(url);
  return ok
    ? null
    : 'GitHub の Releases にある jar のURL（https://github.com/…/releases/download/…/amemaru-〇〇.jar）を入れてください。';
}

const NAMED_TEXT: FieldDef[] = [
  { key: 'name', label: '名前', type: 'text' },
  { key: 'description', label: '説明', type: 'textarea' },
];

export const COLLECTIONS: Record<string, CollectionDef> = {
  news: {
    title: 'お知らせ',
    titleField: 'title',
    idMode: 'auto',
    hasStatus: true,
    sort: byDateDesc('publishAt'),
    defaults: { category: 'site', priority: 'normal', status: 'draft', pinned: false, body: '' },
    help: '公開日時を未来にすると、その日時になるまで表示されません（予約）。重要度「緊急」は HOME にバナーで出ます。',
    fields: [
      { key: 'title', label: 'タイトル', type: 'text', required: true },
      { key: 'category', label: 'カテゴリー', type: 'select', options: toOptions(NEWS_CATEGORIES), required: true },
      { key: 'priority', label: '重要度', type: 'select', options: toOptions(NEWS_PRIORITIES), required: true },
      STATUS,
      { key: 'publishAt', label: '公開日時', type: 'datetime', required: true },
      { key: 'pinned', label: '一覧の先頭に固定する', type: 'checkbox' },
      { key: 'body', label: '本文', type: 'markdown' },
    ],
  },
  modpackVersions: {
    title: 'MODパック',
    titleField: 'version',
    idMode: 'auto',
    hasStatus: true,
    sort: byDateDesc('releasedAt'),
    defaults: { minecraftVersion: '1.20.1', forgeVersion: '', status: 'draft', isLatest: true, changelog: '' },
    help: '「最新版にする」をオンにして保存すると、ほかの版は自動で最新版ではなくなります。はじめかたのダウンロードボタンは、公開中の最新版へリンクします。',
    fields: [
      { key: 'version', label: 'バージョン', type: 'text', required: true, help: '例：0.3.0' },
      { key: 'downloadUrl', label: 'ダウンロードURL（GitHub Releases）', type: 'url', required: true, validate: validateReleaseUrl },
      { key: 'fileSize', label: 'ファイルサイズ', type: 'text', help: '例：約 120 MB' },
      { key: 'minecraftVersion', label: 'Minecraft のバージョン', type: 'text' },
      { key: 'forgeVersion', label: 'Forge のバージョン', type: 'text' },
      { key: 'releasedAt', label: '公開日', type: 'datetime', required: true },
      { key: 'isLatest', label: '最新版にする', type: 'checkbox' },
      STATUS,
      { key: 'changelog', label: '更新内容', type: 'markdown' },
    ],
  },
  modVersions: {
    title: 'MOD本体（amemaru）',
    titleField: 'version',
    idMode: 'auto',
    hasStatus: true,
    sort: byDateDesc('releasedAt'),
    defaults: { status: 'draft', isLatest: true, changelog: '' },
    help:
      'アップデートのときに、遊ぶ人が mods フォルダで入れ替える amemaru の jar です。先に GitHub の Releases に jar を置いてから、そのURLを登録します。' +
      '「最新版にする」をオンにして保存すると、ほかの版は自動で最新版ではなくなります。はじめかたの「amemaru をダウンロード」ボタンは、公開中の最新版へリンクします。' +
      'サーバーの mods の jar も、同じ版にしてください（違うと接続できません）。',
    fields: [
      {
        key: 'version',
        label: 'バージョン',
        type: 'text',
        required: true,
        help: '例：0.3.1。jar の名前の数字が前と同じときは「0.3.0（12月24日）」のように日付を足すと、遊ぶ人が見分けられます。',
      },
      {
        key: 'downloadUrl',
        label: 'ダウンロードURL（GitHub Releases の jar）',
        type: 'url',
        required: true,
        validate: validateJarReleaseUrl,
        help: 'Releases のページで jar のファイル名を右クリックし、「リンクのアドレスをコピー」したものを貼ります。',
      },
      { key: 'fileSize', label: 'ファイルサイズ', type: 'text', help: '例：約 135 MB' },
      { key: 'releasedAt', label: '公開日', type: 'datetime', required: true },
      { key: 'isLatest', label: '最新版にする', type: 'checkbox' },
      STATUS,
      { key: 'changelog', label: '更新内容', type: 'markdown' },
    ],
  },
  faqs: {
    title: 'よくあるトラブル（FAQ）',
    titleField: 'question',
    idMode: 'auto',
    hasStatus: true,
    sort: byOrder,
    defaults: { status: 'draft', order: 100, answer: '' },
    fields: [
      { key: 'question', label: '質問', type: 'text', required: true },
      { key: 'answer', label: '回答', type: 'markdown' },
      { key: 'category', label: '分類（自由）', type: 'text' },
      ORDER,
      STATUS,
    ],
  },
  ruleSections: {
    title: 'ルールの章',
    titleField: 'title',
    idMode: 'auto',
    hasStatus: true,
    sort: byOrder,
    defaults: { status: 'draft', order: 100, body: '' },
    help: '公開中の章を保存すると、ルールのページの「最終更新日」が今日になります。',
    fields: [{ key: 'title', label: '章の名前', type: 'text', required: true }, { key: 'body', label: '本文', type: 'markdown' }, ORDER, STATUS],
  },
  systems: {
    title: 'システム',
    titleField: 'name',
    idMode: 'slug',
    hasStatus: true,
    sort: byOrder,
    defaults: { category: 'other', status: 'draft', order: 100, images: [] },
    fields: [
      { key: 'name', label: 'システム名', type: 'text', required: true },
      { key: 'category', label: 'カテゴリー', type: 'select', options: toOptions(SYSTEM_CATEGORIES), required: true },
      { key: 'summary', label: '概要', type: 'markdown' },
      { key: 'specification', label: '詳しい仕様', type: 'markdown' },
      { key: 'usage', label: '使い方', type: 'markdown' },
      { key: 'notes', label: '注意事項', type: 'markdown' },
      {
        key: 'images',
        label: '関連画像',
        type: 'objects',
        fields: [
          { key: 'url', label: '画像', type: 'image' },
          { key: 'alt', label: '画像の説明（代替テキスト）', type: 'text' },
        ],
      },
      ORDER,
      STATUS,
    ],
  },
  jobs: {
    title: '職業',
    titleField: 'nameJa',
    idMode: 'slug',
    hasStatus: true,
    sort: byOrder,
    defaults: { type: 'combat', status: 'draft', order: 100, roles: [] },
    help: '上位職は「転職元」に元の職業のIDを入れます。11日目に公開してください。スキルと生産アイテムは、一覧の「スキル」「生産アイテム」から編集します。',
    fields: [
      { key: 'nameJa', label: '名前（日本語）', type: 'text', required: true },
      { key: 'nameEn', label: '名前（英語）', type: 'text' },
      {
        key: 'type',
        label: '種類',
        type: 'select',
        options: [
          { value: 'combat', label: '戦闘職' },
          { value: 'craft', label: '生産職' },
        ],
      },
      { key: 'roles', label: 'ロール', type: 'multiselect', options: toOptions(JOB_ROLES) },
      { key: 'roleLabel', label: 'ロールの補足（例：範囲魔法）', type: 'text' },
      { key: 'iconUrl', label: 'アイコン', type: 'image' },
      { key: 'summary', label: '概要', type: 'textarea' },
      { key: 'weapon', label: '武器', type: 'text' },
      { key: 'combatStyle', label: '戦闘スタイル', type: 'textarea' },
      { key: 'strengths', label: '得意分野', type: 'strings' },
      { key: 'weaknesses', label: '苦手分野', type: 'strings' },
      { key: 'recommendedPlaystyle', label: 'おすすめのプレイスタイル', type: 'textarea' },
      { key: 'gauge', label: 'ゲージ', type: 'object', fields: NAMED_TEXT },
      {
        key: 'schools',
        label: '流派',
        type: 'objects',
        fields: [{ key: 'id', label: 'ID（スキルの流派と同じ英字）', type: 'text' }, ...NAMED_TEXT],
      },
      { key: 'specialty', label: '専門分野（生産職）', type: 'text' },
      { key: 'workshop', label: '対応する工房（生産職）', type: 'text' },
      { key: 'baseJob', label: '転職元のID（上位職だけ）', type: 'text' },
      ORDER,
      STATUS,
    ],
  },
  skills: {
    title: 'スキル',
    titleField: 'name',
    idMode: 'slug',
    hasStatus: true,
    sort: byOrder,
    defaults: { type: 'active', status: 'draft', order: 1000, cooldownSec: null },
    help: '上位職で開くスキルは、11日目まで下書きにしておきます。奥義の公開日時は、管理画面のトップの「奥義の公開」でまとめて予約できます。',
    validateDoc: (data) => validateSchedule(data),
    fields: [
      { key: 'name', label: 'スキル名', type: 'text', required: true },
      { key: 'effect', label: '効果', type: 'textarea' },
      {
        key: 'type',
        label: '種類',
        type: 'select',
        options: [
          { value: 'active', label: 'アクティブ' },
          { value: 'passive', label: 'パッシブ' },
          { value: 'awakening', label: '覚醒' },
        ],
      },
      { key: 'school', label: '流派のID', type: 'text' },
      { key: 'cooldownSec', label: 'クールタイム（秒。空なら「準備中」）', type: 'number', nullable: true },
      { key: 'cooldownPerRank', label: '段ごとのクールタイムの増減（秒）', type: 'number', nullable: true },
      { key: 'mpCost', label: 'MP', type: 'number', nullable: true },
      { key: 'minLevel', label: '覚えるレベル', type: 'number', nullable: true },
      { key: 'maxRank', label: '最大の段', type: 'number', nullable: true },
      { key: 'conditions', label: '使用条件', type: 'text' },
      { key: 'upper', label: '上位職で開くスキル', type: 'checkbox' },
      { key: 'ultimate', label: '奥義', type: 'checkbox', help: '「奥義の公開」で、まとめて公開日時を決められます。サイトでは「奥義」と表示します。' },
      ORDER,
      SKILL_STATUS,
      { key: 'publishAt', label: '公開日時（「公開を予約」のとき）', type: 'datetime', help: 'この日時になるまで、サイトにも通信にも出ません。' },
    ],
  },
  craftables: {
    title: '生産アイテム',
    titleField: 'name',
    idMode: 'slug',
    hasStatus: true,
    sort: byOrder,
    defaults: { status: 'draft', order: 1000 },
    fields: [
      { key: 'name', label: 'アイテム名', type: 'text', required: true },
      { key: 'description', label: '説明', type: 'textarea' },
      { key: 'materials', label: '必要素材', type: 'textarea' },
      { key: 'imageUrl', label: '画像', type: 'image' },
      { key: 'generation', label: '世代（章）', type: 'number', nullable: true },
      { key: 'slot', label: '部位', type: 'text' },
      ORDER,
      STATUS,
    ],
  },
  floorDetails: {
    title: '階の詳細',
    titleField: 'name',
    idMode: 'slug',
    hasStatus: false,
    sort: (a, b) => Number(a.id) - Number(b.id),
    defaults: { announced: false, releaseAt: null },
    help: '解放の状態と日時は「階層の解放」で切り替えます（ボス・ギミックもまとめて切り替わります）。',
    fields: [
      { key: 'name', label: '階の名前', type: 'text', required: true },
      { key: 'chapter', label: '章', type: 'number', nullable: true },
      { key: 'chapterTitle', label: '章の名前', type: 'text' },
      { key: 'imageUrl', label: 'エリア画像', type: 'image' },
      { key: 'features', label: 'エリアの特徴', type: 'markdown' },
      { key: 'monsters', label: '出現モンスター', type: 'strings' },
      {
        key: 'recommendedLevel',
        label: '推奨レベル',
        type: 'object',
        fields: [
          { key: 'min', label: '下限', type: 'number' },
          { key: 'max', label: '上限', type: 'number' },
        ],
      },
      { key: 'items', label: '入手可能なアイテム', type: 'strings' },
      { key: 'bossIds', label: 'ボスのID', type: 'strings' },
      { key: 'gimmickIds', label: 'ギミックのID', type: 'strings' },
    ],
  },
  bosses: {
    title: 'ボス',
    titleField: 'name',
    idMode: 'slug',
    hasStatus: false,
    sort: (a, b) => Number(a.floorNumber ?? 0) - Number(b.floorNumber ?? 0),
    defaults: { announced: false, releaseAt: null },
    help: '解放の状態は「階層の解放」で、階ごとにまとめて切り替わります。',
    fields: [
      { key: 'floorNumber', label: '出現する階', type: 'number', required: true },
      { key: 'name', label: 'ボス名', type: 'text', required: true },
      { key: 'imageUrl', label: '画像', type: 'image' },
      { key: 'hp', label: 'HP', type: 'number', nullable: true },
      { key: 'hpNote', label: 'HP の補足', type: 'text' },
      { key: 'basicInfo', label: '基本情報', type: 'markdown' },
      { key: 'attackPatterns', label: '攻撃パターン', type: 'objects', fields: NAMED_TEXT },
      { key: 'specialSkills', label: '特殊スキル', type: 'objects', fields: NAMED_TEXT },
      { key: 'tips', label: '攻略のヒント', type: 'markdown' },
      { key: 'recommendedParty', label: '推奨パーティー構成', type: 'markdown' },
      { key: 'gimmickIds', label: '関連ギミックのID', type: 'strings' },
    ],
  },
  gimmicks: {
    title: 'ギミック',
    titleField: 'name',
    idMode: 'slug',
    hasStatus: false,
    sort: (a, b) => Number(a.floorNumber ?? 0) - Number(b.floorNumber ?? 0) || Number(a.order ?? 0) - Number(b.order ?? 0),
    defaults: { announced: false, releaseAt: null, hints: [], order: 1 },
    help: 'ギミックを足したら、その階の詳細の「ギミックのID」にもIDを入れてください。解放の状態は「階層の解放」でまとめて切り替わります。',
    fields: [
      { key: 'floorNumber', label: '階', type: 'number', required: true },
      { key: 'name', label: 'ギミック名', type: 'text', required: true },
      { key: 'summary', label: '概要（常に表示）', type: 'textarea' },
      { key: 'trigger', label: '発生条件（常に表示）', type: 'textarea' },
      { key: 'hints', label: 'ヒント（上から順に1つずつ開く）', type: 'strings' },
      { key: 'steps', label: '攻略手順（ネタバレ）', type: 'markdown' },
      { key: 'solution', label: '正解（ネタバレ）', type: 'markdown' },
      ORDER,
    ],
  },
};

/** コレクションのパス（jobs/knight/skills など）から定義を探す */
export function collectionDefOf(collectionPath: string): CollectionDef | undefined {
  const name = collectionPath.split('/').filter(Boolean).at(-1) ?? '';
  return COLLECTIONS[name];
}

// ---------- 1ページ1ドキュメント ----------

export interface SiteContentDef {
  title: string;
  /** 下書きを経て公開するか（false なら直接公開） */
  drafts: boolean;
  fields: FieldDef[];
  /** 公開したときに見るページ */
  viewPath: string;
  help?: string;
}

export const SITE_CONTENTS: Record<string, SiteContentDef> = {
  home: {
    title: 'HOME',
    drafts: true,
    viewPath: '/',
    fields: [
      { key: 'catchCopy', label: 'キャッチコピー', type: 'text' },
      { key: 'catchCopyCandidates', label: 'キャッチコピーの候補（メモ。サイトには出ません）', type: 'strings' },
      { key: 'keyVisualUrl', label: 'キービジュアル（未登録なら CSS の背景）', type: 'image' },
      {
        key: 'trailerUrl',
        label: 'トレーラー動画（YouTube の URL）',
        type: 'url',
        help: 'YouTube の動画の URL です。「限定公開」の動画でも使えます。HOME のいちばん上に出て、再生ボタンを押すまで動画は読み込みません。空なら出しません。',
        validate: validateTrailerUrl,
      },
      { key: 'introText', label: '紹介文', type: 'markdown' },
      {
        key: 'features',
        label: '特徴カード',
        type: 'objects',
        fields: [
          { key: 'title', label: '見出し', type: 'text' },
          { key: 'body', label: '本文', type: 'textarea' },
          { key: 'iconUrl', label: 'アイコン', type: 'image' },
          ORDER,
        ],
      },
      { key: 'worldStory', label: '世界観・ストーリー（1日目に分かる範囲だけ）', type: 'markdown' },
      {
        key: 'worldImages',
        label: '世界観の画像',
        type: 'objects',
        fields: [
          { key: 'url', label: '画像', type: 'image' },
          { key: 'alt', label: '画像の説明', type: 'text' },
        ],
      },
      {
        key: 'characters',
        label: '主な登場人物',
        type: 'objects',
        fields: [
          { key: 'name', label: '名前', type: 'text' },
          { key: 'description', label: '紹介', type: 'textarea' },
          { key: 'imageUrl', label: '画像', type: 'image' },
        ],
      },
      {
        key: 'glossary',
        label: '世界のことば',
        type: 'objects',
        fields: [
          { key: 'term', label: 'ことば', type: 'text' },
          { key: 'description', label: '説明', type: 'textarea' },
        ],
      },
    ],
  },
  start: {
    title: 'はじめかた',
    drafts: true,
    viewPath: '/start',
    fields: [
      { key: 'serverAddress', label: 'サーバーアドレス', type: 'text' },
      {
        key: 'requirements',
        label: '推奨スペック（表）',
        type: 'objects',
        fields: [
          { key: 'item', label: '項目', type: 'text' },
          { key: 'minimum', label: '最低', type: 'text' },
          { key: 'recommended', label: '推奨', type: 'text' },
        ],
      },
      { key: 'recommendedRamGb', label: '推奨メモリ（GB）', type: 'number', nullable: true },
      { key: 'minimumRamGb', label: '最低メモリ（GB）', type: 'number', nullable: true },
      { key: 'ramNote', label: 'メモリの注意', type: 'markdown' },
      {
        key: 'steps',
        label: '遊べるまでの手順',
        type: 'objects',
        fields: [
          { key: 'title', label: '見出し', type: 'text' },
          { key: 'body', label: '本文', type: 'markdown' },
          { key: 'imageUrl', label: '画像', type: 'image' },
          ORDER,
        ],
      },
      {
        key: 'updateSteps',
        label: 'アップデートの手順（amemaru の入れ替え）',
        type: 'objects',
        help: '「アップデートのしかた」に番号つきで出ます。手順の上には「amemaru をダウンロード」ボタンが自動で出ます。',
        fields: [
          { key: 'title', label: '見出し', type: 'text' },
          { key: 'body', label: '本文', type: 'markdown' },
          { key: 'imageUrl', label: '画像', type: 'image' },
          ORDER,
        ],
      },
      { key: 'updateGuide', label: 'アップデートの補足（手順の下に出ます）', type: 'markdown' },
    ],
  },
  penalties: {
    title: 'ペナルティ',
    drafts: true,
    viewPath: '/rules#penalties',
    help: '公開すると、ルールのページの「最終更新日」が今日になります。',
    fields: [
      {
        key: 'rows',
        label: 'ペナルティの段階',
        type: 'objects',
        fields: [
          { key: 'level', label: '段階', type: 'text' },
          { key: 'name', label: '内容', type: 'text' },
          { key: 'description', label: '説明', type: 'text' },
        ],
      },
      { key: 'note', label: '表の下の注記', type: 'markdown' },
    ],
  },
  privacy: {
    title: 'プライバシーポリシー',
    drafts: true,
    viewPath: '/privacy',
    fields: [{ key: 'body', label: '本文', type: 'markdown' }],
  },
  contact: {
    title: 'お問い合わせのページ',
    drafts: false,
    viewPath: '/contact',
    help: '届いた問い合わせは、管理画面のトップの「問い合わせ」で確認できます。',
    fields: [
      { key: 'intro', label: 'フォームの上に出す案内（返信の方法や目安など）', type: 'markdown' },
      { key: 'replyToHelp', label: '「返信先（Discord のユーザー名）」欄の説明（空なら「運営からの返信が必要なときに入力してください。」）', type: 'text' },
      {
        key: 'extraLocations',
        label: '「発生場所・階層」に足す選択肢（解放済みの階と「その他」は自動で入ります）',
        type: 'strings',
      },
    ],
  },
  schedule: {
    title: '日程設定',
    drafts: false,
    viewPath: '/guide',
    help: '1日目の日付を入れると、各階の予定日（N階 = 1日目 + (N - 1)日の解放時刻）を自動で計算して表示します。予定日を過ぎても自動では公開されません。',
    fields: [
      { key: 'day1Date', label: '1日目の日付（未定なら空）', type: 'date' },
      { key: 'floorReleaseTime', label: '階層の解放時刻', type: 'time' },
      { key: 'nightEventTime', label: '夜のイベントの時刻', type: 'time' },
      { key: 'finalBattleTime', label: '最終決戦の時刻', type: 'time' },
      { key: 'epilogueDays', label: 'エピローグの日数', type: 'number' },
      { key: 'timezone', label: 'タイムゾーン', type: 'text', readOnly: true },
    ],
  },
  site: {
    title: 'サイト全体（フッター）',
    drafts: false,
    viewPath: '/',
    fields: [
      {
        key: 'externalLinks',
        label: 'フッターの外部リンク',
        type: 'objects',
        fields: [
          { key: 'label', label: '表示する名前', type: 'text' },
          { key: 'url', label: 'URL', type: 'url' },
        ],
      },
      { key: 'copyright', label: 'コピーライト表記（空なら「© 2026 AMEMARU: LOST CONNECTION」）', type: 'text' },
    ],
  },
};
