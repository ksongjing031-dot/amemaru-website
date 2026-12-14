import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Skeleton } from '../components/ui/Skeleton';
import { INQUIRY_CATEGORIES, INQUIRY_STATUSES, labelOf, type Inquiry } from '../data/inquiry';
import { formatDateTime } from '../lib/date';
import { usePageMeta } from '../lib/usePageMeta';
import { listDocs } from './adminFirebase';
import { InquiryStatusBadge } from './InquiryStatusBadge';
import styles from './admin.module.css';
import common from '../components/ui/common.module.css';

/** 問い合わせの一覧（新しい順。カテゴリー・対応状況・キーワードで絞り込み） */
export default function InquiriesPage() {
  usePageMeta('問い合わせ');
  const [inquiries, setInquiries] = useState<Inquiry[] | null>(null);
  const [error, setError] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [keyword, setKeyword] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const list = (await listDocs('inquiries')) as unknown as Inquiry[];
      list.sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
      setInquiries(list);
    } catch (e) {
      setError(`読み込めませんでした：${e instanceof Error ? e.message : String(e)}`);
    }
  }, []);

  useEffect(() => {
    // 一覧を読み込む（読み込みが終わったら、その結果で表示を変える）
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const words = keyword.trim().toLowerCase();
  const shown = (inquiries ?? []).filter(
    (inquiry) =>
      (!category || inquiry.category === category) &&
      (!status || inquiry.status === status) &&
      (!words ||
        [inquiry.id, inquiry.playerName, inquiry.body, inquiry.report?.targetPlayer, inquiry.replyTo]
          .join(' ')
          .toLowerCase()
          .includes(words)),
  );
  const countOf = (id: string) => (inquiries ?? []).filter((inquiry) => inquiry.status === id).length;

  return (
    <div className={styles.page}>
      <div className={styles.titleRow}>
        <h1 className={styles.title}>問い合わせ</h1>
        <button type="button" className="button" onClick={load}>
          最新の状態にする
        </button>
      </div>
      <p className={styles.help}>
        お問い合わせフォームから届いた内容です。読めるのは管理者だけです。対応状況とメモは、詳細の画面で変えられます。
      </p>

      <div className={styles.field}>
        <span className={styles.label}>対応状況</span>
        <ul className={common.chips}>
          <li>
            <button type="button" className={common.chip} aria-pressed={status === ''} onClick={() => setStatus('')}>
              すべて（{inquiries?.length ?? 0}）
            </button>
          </li>
          {INQUIRY_STATUSES.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className={common.chip}
                aria-pressed={status === item.id}
                onClick={() => setStatus(item.id)}
              >
                {item.label}（{countOf(item.id)}）
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className={styles.field}>
        <span className={styles.label}>種類</span>
        <ul className={common.chips}>
          <li>
            <button type="button" className={common.chip} aria-pressed={category === ''} onClick={() => setCategory('')}>
              すべて
            </button>
          </li>
          {INQUIRY_CATEGORIES.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className={common.chip}
                aria-pressed={category === item.id}
                onClick={() => setCategory(item.id)}
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      </div>

      <input
        className={styles.input}
        type="search"
        placeholder="番号・プレイヤー名・内容で絞り込む"
        aria-label="番号・プレイヤー名・内容で絞り込む"
        value={keyword}
        onChange={(event) => setKeyword(event.target.value)}
        style={{ maxWidth: '28rem' }}
      />

      {error && <p className={styles.errorBox}>{error}</p>}
      {!inquiries && !error && <Skeleton lines={6} />}
      {inquiries && shown.length === 0 && <p className={styles.notice}>当てはまる問い合わせはありません。</p>}
      {shown.length > 0 && (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">受付日時</th>
                <th scope="col">番号</th>
                <th scope="col">種類</th>
                <th scope="col">プレイヤー名</th>
                <th scope="col">内容</th>
                <th scope="col">対応状況</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((inquiry) => (
                <tr key={inquiry.id}>
                  <td style={{ whiteSpace: 'nowrap' }}>{inquiry.createdAt ? formatDateTime(inquiry.createdAt) : '—'}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <Link to={`/admin/inquiries/${inquiry.id}`}>{inquiry.id}</Link>
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>{labelOf(INQUIRY_CATEGORIES, inquiry.category)}</td>
                  <td>{inquiry.playerName}</td>
                  <td style={{ minWidth: '16rem' }}>
                    {inquiry.body.length > 60 ? `${inquiry.body.slice(0, 60)}…` : inquiry.body}
                    {(inquiry.attachments?.length ?? 0) > 0 && (
                      <span className={styles.help}>（画像 {inquiry.attachments?.length} 枚）</span>
                    )}
                  </td>
                  <td>
                    <InquiryStatusBadge status={inquiry.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
