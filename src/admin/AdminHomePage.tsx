import { Link } from 'react-router';
import { usePageMeta } from '../lib/usePageMeta';
import styles from './admin.module.css';

const GROUPS = [
  {
    title: 'よく使うもの',
    items: [
      { to: '/admin/floors', label: '階層の解放', note: '未解放・解放予定・解放済みの切り替え、今すぐ解放、日時の予約' },
      { to: '/admin/ultimates', label: '奥義の公開', note: '奥義をサイトに出す日時の予約、今すぐ公開、下書きに戻す' },
      { to: '/admin/inquiries', label: '問い合わせ', note: '届いた内容の確認、対応状況・メモ' },
      { to: '/admin/c/news', label: 'お知らせ', note: '作成・予約・ピン留め' },
      { to: '/admin/c/modVersions', label: 'MOD本体（amemaru）', note: 'アップデートの jar の登録・最新版の切り替え' },
      { to: '/admin/c/modpackVersions', label: 'MODパック', note: 'はじめての人の ZIP の登録・最新版の切り替え' },
      { to: '/admin/site/schedule', label: '日程設定', note: '1日目の日付・解放時刻' },
    ],
  },
  {
    title: 'ページの内容（下書きを確認して公開）',
    items: [
      { to: '/admin/site/home', label: 'HOME', note: 'キャッチコピー・紹介文・特徴・世界観' },
      { to: '/admin/site/start', label: 'はじめかた', note: '手順・推奨スペック・サーバーアドレス' },
      { to: '/admin/c/faqs', label: 'よくあるトラブル', note: 'はじめかたの FAQ' },
      { to: '/admin/c/ruleSections', label: 'ルールの章', note: '章の追加・編集・並び替え' },
      { to: '/admin/site/penalties', label: 'ペナルティ', note: 'ルールのページの表' },
      { to: '/admin/site/privacy', label: 'プライバシーポリシー', note: '' },
      { to: '/admin/site/contact', label: 'お問い合わせのページ', note: '案内文・返信先の説明・発生場所の選択肢' },
      { to: '/admin/site/site', label: 'サイト全体', note: 'フッターの外部リンク・コピーライト' },
    ],
  },
  {
    title: 'ゲームの情報',
    items: [
      { to: '/admin/c/jobs', label: '職業', note: '職業・スキル・生産アイテム' },
      { to: '/admin/c/systems', label: 'システム', note: '' },
      { to: '/admin/c/floorDetails', label: '階の詳細', note: '特徴・モンスター・アイテム' },
      { to: '/admin/c/bosses', label: 'ボス', note: '' },
      { to: '/admin/c/gimmicks', label: 'ギミック', note: 'ヒントと正解' },
    ],
  },
];

export default function AdminHomePage() {
  usePageMeta('管理画面');
  return (
    <div className={styles.page}>
      <h1 className={styles.title}>管理画面</h1>
      {GROUPS.map((group) => (
        <section key={group.title} className={styles.menuGroup}>
          <h2>{group.title}</h2>
          <ul className={styles.menu}>
            {group.items.map((item) => (
              <li key={item.to}>
                <Link to={item.to}>
                  <strong>{item.label}</strong>
                  {item.note && <span className={styles.help}>{item.note}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
