export interface NavItem {
  to: string;
  /** ナビに出す英語の表記 */
  en: string;
  /** 英語の下に添える日本語 */
  ja: string;
  /** 下の階層のURLでは「現在のページ」にしない（HOMEだけ） */
  end?: boolean;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { to: '/', en: 'HOME', ja: 'ホーム', end: true },
  { to: '/start', en: 'START', ja: 'はじめかた' },
  { to: '/news', en: 'NEWS', ja: 'お知らせ' },
  { to: '/rules', en: 'RULES', ja: 'ルール' },
  { to: '/system', en: 'SYSTEM', ja: 'システム' },
  { to: '/jobs', en: 'JOB', ja: '職業' },
  { to: '/guide', en: 'GUIDE', ja: '攻略情報' },
  { to: '/contact', en: 'CONTACT', ja: 'お問い合わせ' },
];

/** ヘッダー右端の「ダウンロード」ボタンの行き先 */
export const DOWNLOAD_PATH = '/start#download';
