import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { Skeleton } from '../components/ui/Skeleton';
import { formatDateTime } from '../lib/date';
import { usePageMeta } from '../lib/usePageMeta';
import { listDocs, type AdminDoc } from './adminFirebase';
import { collectionDefOf } from './schema';
import styles from './admin.module.css';

export function StatusBadge({ data, now }: { data: Record<string, unknown>; now: number }) {
  if ('announced' in data && !('status' in data)) {
    const releaseAt = data.releaseAt instanceof Date ? data.releaseAt : null;
    if (data.announced !== true) return <span className={`${styles.status} ${styles.statusHidden}`}>未解放</span>;
    if (!releaseAt || releaseAt.getTime() > now) return <span className={`${styles.status} ${styles.statusScheduled}`}>解放予定</span>;
    return <span className={`${styles.status} ${styles.statusPublished}`}>解放済み</span>;
  }
  if (data.status === 'published') {
    const at = data.publishAt instanceof Date ? data.publishAt : null;
    if (at && at.getTime() > now) return <span className={`${styles.status} ${styles.statusScheduled}`}>予約（{formatDateTime(at)}）</span>;
    return <span className={`${styles.status} ${styles.statusPublished}`}>公開</span>;
  }
  // スキルの「公開を予約」：公開日時を過ぎると、自動で公開される
  if (data.status === 'scheduled') {
    const at = data.publishAt instanceof Date ? data.publishAt : null;
    if (!at) return <span className={`${styles.status} ${styles.statusDraft}`}>予約（日時なし・公開されません）</span>;
    if (at.getTime() > now) return <span className={`${styles.status} ${styles.statusScheduled}`}>予約（{formatDateTime(at)}）</span>;
    return <span className={`${styles.status} ${styles.statusPublished}`}>公開（{formatDateTime(at)}から）</span>;
  }
  return <span className={`${styles.status} ${styles.statusDraft}`}>下書き</span>;
}

/** コレクションの一覧（お知らせ・FAQ・職業・スキルなど共通） */
export default function CollectionPage() {
  const collectionPath = useParams()['*'] ?? '';
  const def = collectionDefOf(collectionPath);
  usePageMeta(def ? `${def.title}の管理` : '管理画面');
  const [docs, setDocs] = useState<AdminDoc[] | null>(null);
  const [error, setError] = useState('');
  const [keyword, setKeyword] = useState('');
  const [now, setNow] = useState(0);

  const load = useCallback(async () => {
    setError('');
    try {
      const list = await listDocs(collectionPath);
      setDocs(def?.sort ? list.sort(def.sort) : list);
      setNow(Date.now());
    } catch (e) {
      setError(`読み込めませんでした：${e instanceof Error ? e.message : String(e)}`);
    }
  }, [collectionPath, def]);

  useEffect(() => {
    // 一覧を読み込む（読み込みが終わったら、その結果で表示を変える）
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  if (!def) return <p className={styles.errorBox}>このコレクションは管理画面で扱えません：{collectionPath}</p>;

  const parentJob = collectionPath.match(/^jobs\/([^/]+)\//)?.[1];
  const shown = (docs ?? []).filter((d) => String(d[def.titleField] ?? d.id).toLowerCase().includes(keyword.trim().toLowerCase()));

  return (
    <div className={styles.page}>
      <div className={styles.titleRow}>
        <h1 className={styles.title}>
          {def.title}
          {parentJob && <span className={styles.help}>（{parentJob}）</span>}
        </h1>
        <Link to={`/admin/new/${collectionPath}`} className="button button--primary">
          ＋ 新しく作る
        </Link>
      </div>
      {def.help && <p className={styles.notice}>{def.help}</p>}
      {parentJob && <Link to="/admin/c/jobs">← 職業の一覧へ</Link>}
      <input className={styles.input} type="search" placeholder="名前で絞り込む" value={keyword} onChange={(e) => setKeyword(e.target.value)} style={{ maxWidth: '24rem' }} />
      {error && <p className={styles.errorBox}>{error}</p>}
      {!docs && !error && <Skeleton lines={6} />}
      {docs && (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">名前</th>
                <th scope="col">状態</th>
                <th scope="col">ID</th>
                <th scope="col">更新</th>
                {collectionPath === 'jobs' && <th scope="col">中身</th>}
              </tr>
            </thead>
            <tbody>
              {shown.map((d) => (
                <tr key={d.id}>
                  <td>
                    <Link to={`/admin/d/${d.path}`}>{String(d[def.titleField] || '（名前なし）')}</Link>
                  </td>
                  <td>
                    <StatusBadge data={d} now={now} />
                  </td>
                  <td>
                    <code>{d.id}</code>
                  </td>
                  <td className={styles.help}>{d.updatedAt instanceof Date ? formatDateTime(d.updatedAt) : '—'}</td>
                  {collectionPath === 'jobs' && (
                    <td>
                      <div className={styles.row}>
                        {d.type === 'craft' ? (
                          <Link to={`/admin/c/jobs/${d.id}/craftables`}>生産アイテム</Link>
                        ) : (
                          <Link to={`/admin/c/jobs/${d.id}/skills`}>スキル</Link>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {shown.length === 0 && <p className={styles.help} style={{ padding: 'var(--space-3)' }}>まだありません。</p>}
        </div>
      )}
    </div>
  );
}
