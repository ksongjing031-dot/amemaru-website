/*
 * お問い合わせの項目・入力の検証・問い合わせ番号。
 * 条件は Security Rules（firestore.rules の isValidInquiry）と同じにしておく。
 * ルールのテストでも、このファイルで作った内容を送って確かめている。
 */

export const INQUIRY_CATEGORIES = [
  { id: 'bug', label: 'バグ・不具合報告' },
  { id: 'report', label: '迷惑行為・違反報告' },
  { id: 'question', label: 'ゲームに関する質問' },
  { id: 'request', label: '改善要望・提案' },
  { id: 'other', label: 'その他' },
] as const;

export type InquiryCategory = (typeof INQUIRY_CATEGORIES)[number]['id'];

export const INQUIRY_STATUSES = [
  { id: 'new', label: '未対応' },
  { id: 'in_progress', label: '対応中' },
  { id: 'resolved', label: '対応済み' },
  { id: 'no_action', label: '対応不要' },
] as const;

export type InquiryStatus = (typeof INQUIRY_STATUSES)[number]['id'];

export const BUG_FREQUENCIES = [
  { id: 'always', label: '毎回起きる' },
  { id: 'sometimes', label: 'ときどき起きる' },
  { id: 'once', label: '一度だけ起きた' },
] as const;

export type BugFrequency = (typeof BUG_FREQUENCIES)[number]['id'];

export const LIMITS = {
  bodyMin: 10,
  bodyMax: 3000,
  location: 60,
  relatedPlayers: 200,
  replyTo: 40,
  bugField: 1000,
  violation: 200,
  attachments: 3,
  attachmentBytes: 5 * 1024 * 1024,
} as const;

/** Minecraft のID（英数字とアンダースコア、3〜16文字） */
export const PLAYER_NAME_PATTERN = /^[A-Za-z0-9_]{3,16}$/;

export const ATTACHMENT_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] as const;

const EXTENSIONS: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

export function labelOf<T extends { id: string; label: string }>(list: readonly T[], id: string | undefined): string {
  return list.find((item) => item.id === id)?.label ?? id ?? '';
}

// ---------- 問い合わせ番号 ----------

/** 紛らわしい文字（0・O、1・I・L）を除いた英数字 */
export const ID_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

/** 例：AML-20261224-7KQ3XZ */
export const INQUIRY_ID_PATTERN = /^AML-\d{8}-[2-9A-HJKMNP-Z]{6}$/;

const ymdFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Tokyo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** 日本時間の日付（YYYYMMDD） */
export function jstYmd(date: Date): string {
  const parts = Object.fromEntries(ymdFormatter.formatToParts(date).map((part) => [part.type, part.value]));
  return `${parts.year}${parts.month}${parts.day}`;
}

function defaultRandomBytes(length: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(length));
}

/**
 * 問い合わせ番号を作る（AML-YYYYMMDD-XXXXXX）。
 * Cloud Functions を使わないので連番にはせず、ランダムな6文字にする（1日に約8億通り）。
 */
export function generateInquiryId(now = new Date(), randomBytes = defaultRandomBytes): string {
  // 31文字で割り切れる範囲（0〜247）だけ使い、文字の出やすさに偏りが出ないようにする
  const limit = 256 - (256 % ID_ALPHABET.length);
  let suffix = '';
  while (suffix.length < 6) {
    for (const byte of randomBytes(12)) {
      if (byte < limit && suffix.length < 6) suffix += ID_ALPHABET[byte % ID_ALPHABET.length];
    }
  }
  return `AML-${jstYmd(now)}-${suffix}`;
}

// ---------- 入力欄 ----------

export interface InquiryForm {
  category: InquiryCategory | '';
  playerName: string;
  body: string;
  /** 発生日時（日本時間。入力欄の値 YYYY-MM-DDTHH:mm） */
  occurredAt: string;
  location: string;
  relatedPlayers: string;
  /** 返信先（Discord のユーザー名） */
  replyTo: string;
  bugConditions: string;
  bugSteps: string;
  bugExpected: string;
  bugActual: string;
  bugFrequency: BugFrequency | '';
  targetPlayer: string;
  violation: string;
  agreed: boolean;
}

export const EMPTY_FORM: InquiryForm = {
  category: '',
  playerName: '',
  body: '',
  occurredAt: '',
  location: '',
  relatedPlayers: '',
  replyTo: '',
  bugConditions: '',
  bugSteps: '',
  bugExpected: '',
  bugActual: '',
  bugFrequency: '',
  targetPlayer: '',
  violation: '',
  agreed: false,
};

export function isInquiryCategory(value: unknown): value is InquiryCategory {
  return INQUIRY_CATEGORIES.some((category) => category.id === value);
}

/**
 * 文字数。Security Rules と同じ数え方にする（UTF-16 の数。絵文字などは2文字と数える）。
 * ルールのテスト「絵文字は2文字と数える」で、Emulator の数え方を確かめている。
 */
export function countChars(text: string): number {
  return text.length;
}

const DATETIME_LOCAL = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

/** 入力欄の日時（日本時間）を Date にする。形が違えば null */
export function parseJstDateTime(value: string): Date | null {
  if (!DATETIME_LOCAL.test(value)) return null;
  const date = new Date(`${value}:00+09:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export type FormErrors = Partial<Record<keyof InquiryForm | 'attachments', string>>;

const PLAYER_NAME_MESSAGE = 'Minecraft のID（英数字とアンダースコア、3〜16文字）を入力してください。';

function tooLong(text: string, max: number): string | undefined {
  const length = countChars(text.trim());
  return length > max ? `${max}文字までです（いま ${length} 文字）。` : undefined;
}

/** 入力の検証。問題がなければ空のオブジェクト */
export function validateInquiryForm(form: InquiryForm): FormErrors {
  const errors: FormErrors = {};
  const set = (key: keyof FormErrors, message: string | undefined) => {
    if (message) errors[key] = message;
  };

  if (!isInquiryCategory(form.category)) set('category', 'お問い合わせの種類を選んでください。');

  const playerName = form.playerName.trim();
  if (!playerName) set('playerName', 'プレイヤー名を入力してください。');
  else if (!PLAYER_NAME_PATTERN.test(playerName)) set('playerName', PLAYER_NAME_MESSAGE);

  const bodyLength = countChars(form.body.trim());
  if (bodyLength === 0) set('body', '内容を入力してください。');
  else if (bodyLength < LIMITS.bodyMin) set('body', `内容は${LIMITS.bodyMin}文字以上で書いてください（いま ${bodyLength} 文字）。`);
  else if (bodyLength > LIMITS.bodyMax) set('body', `内容は${LIMITS.bodyMax}文字までです（いま ${bodyLength} 文字）。`);

  if (form.occurredAt && !parseJstDateTime(form.occurredAt)) set('occurredAt', '発生日時を正しく入力してください。');
  set('location', tooLong(form.location, LIMITS.location));
  set('relatedPlayers', tooLong(form.relatedPlayers, LIMITS.relatedPlayers));
  if (/[\r\n]/.test(form.replyTo)) set('replyTo', '1行で入力してください。');
  else set('replyTo', tooLong(form.replyTo, LIMITS.replyTo));

  if (form.category === 'bug') {
    set('bugConditions', tooLong(form.bugConditions, LIMITS.bugField));
    set('bugSteps', tooLong(form.bugSteps, LIMITS.bugField));
    set('bugExpected', tooLong(form.bugExpected, LIMITS.bugField));
    set('bugActual', tooLong(form.bugActual, LIMITS.bugField));
  }

  if (form.category === 'report') {
    const target = form.targetPlayer.trim();
    if (!target) set('targetPlayer', '対象のプレイヤー名を入力してください。');
    else if (!PLAYER_NAME_PATTERN.test(target)) set('targetPlayer', PLAYER_NAME_MESSAGE);
    set('violation', tooLong(form.violation, LIMITS.violation));
  }

  if (!form.agreed) set('agreed', 'プライバシーポリシーへの同意が必要です。');
  return errors;
}

// ---------- 送る内容 ----------

export interface InquiryPayload {
  category: InquiryCategory;
  playerName: string;
  body: string;
  status: 'new';
  agreedToPrivacy: true;
  occurredAt?: Date;
  location?: string;
  relatedPlayers?: string;
  replyTo?: string;
  attachments?: string[];
  bug?: Partial<Record<'conditions' | 'steps' | 'expected' | 'actual', string>> & { frequency?: BugFrequency };
  report?: { targetPlayer: string; violation?: string };
}

/** 添付ファイルの保存名（1.png, 2.jpg …）。ルールで許可している名前だけを使う */
export function attachmentNames(types: string[]): string[] {
  return types.map((type, i) => `${i + 1}.${EXTENSIONS[type] ?? 'png'}`);
}

/**
 * 入力欄の値から、Firestore に送る内容を作る（空の任意項目は送らない）。
 * 先に validateInquiryForm で検証しておくこと。作成日時は送るときに付ける。
 */
export function buildInquiryPayload(form: InquiryForm, attachments: string[] = []): InquiryPayload {
  if (!isInquiryCategory(form.category)) throw new Error('カテゴリーが選ばれていません');
  const payload: InquiryPayload = {
    category: form.category,
    playerName: form.playerName.trim(),
    body: form.body.trim(),
    status: 'new',
    agreedToPrivacy: true,
  };

  const occurredAt = parseJstDateTime(form.occurredAt);
  if (occurredAt) payload.occurredAt = occurredAt;
  const optional = { location: form.location, relatedPlayers: form.relatedPlayers, replyTo: form.replyTo } as const;
  for (const [key, value] of Object.entries(optional) as Array<[keyof typeof optional, string]>) {
    if (value.trim()) payload[key] = value.trim();
  }
  if (attachments.length > 0) payload.attachments = attachments.slice(0, LIMITS.attachments);

  if (form.category === 'bug') {
    const bug: NonNullable<InquiryPayload['bug']> = {};
    if (form.bugConditions.trim()) bug.conditions = form.bugConditions.trim();
    if (form.bugSteps.trim()) bug.steps = form.bugSteps.trim();
    if (form.bugExpected.trim()) bug.expected = form.bugExpected.trim();
    if (form.bugActual.trim()) bug.actual = form.bugActual.trim();
    if (form.bugFrequency) bug.frequency = form.bugFrequency;
    if (Object.keys(bug).length > 0) payload.bug = bug;
  }

  if (form.category === 'report') {
    payload.report = { targetPlayer: form.targetPlayer.trim() };
    if (form.violation.trim()) payload.report.violation = form.violation.trim();
  }
  return payload;
}

// ---------- 管理画面で読むとき ----------

export interface Inquiry extends Omit<InquiryPayload, 'status' | 'agreedToPrivacy'> {
  id: string;
  status: InquiryStatus;
  createdAt?: Date;
  updatedAt?: Date;
  updatedBy?: string;
  /** 管理者用のメモ（管理者だけが読める） */
  adminNote?: string;
}
