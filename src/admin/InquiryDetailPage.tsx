import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Skeleton } from '../components/ui/Skeleton';
import {
  BUG_FREQUENCIES,
  INQUIRY_CATEGORIES,
  INQUIRY_STATUSES,
  labelOf,
  type Inquiry,
  type InquiryStatus,
} from '../data/inquiry';
import { formatDateTime } from '../lib/date';
import { usePageMeta } from '../lib/usePageMeta';
import { inquiryAttachmentUrl, readDoc, removeInquiry, saveDoc } from './adminFirebase';
import { InquiryStatusBadge } from './InquiryStatusBadge';
import styles from './admin.module.css';

const NONE = '（なし）';

type AttachmentState = { name: string; url: string | null | undefined; error?: string };

/** 問い合わせの詳細（内容の確認、対応状況と管理者用メモの変更、削除） */
export default function InquiryDetailPage() {
  const id = useParams().id ?? '';
  usePageMeta(`問い合わせ ${id}`);
  const navigate = useNavigate();
  const [inquiry, setInquiry] = useState<Inquiry | null | undefined>(undefined);
  const [error, setError] = useState('');
  const [status, setStatus] = useState<InquiryStatus>('new');
  const [adminNote, setAdminNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [attachments, setAttachments] = useState<AttachmentState[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const doc = (await readDoc(`inquiries/${id}`)) as unknown as Inquiry | null;
      setInquiry(doc);
      if (!doc) return;
      setStatus(doc.status);
      setAdminNote(doc.adminNote ?? '');
      const names = doc.attachments ?? [];
      setAttachments(names.map((name) => ({ name, url: undefined })));
      const urls = await Promise.all(
        names.map(async (name): Promise<AttachmentState> => {
          try {
            return { name, url: await inquiryAttachmentUrl(id, name) };
          } catch (e) {
            return { name, url: null, error: e instanceof Error ? e.message : String(e) };
          }
        }),
      );
      setAttachments(urls);
    } catch (e) {
      setError(`読み込めませんでした：${e instanceof Error ? e.message : String(e)}`);
    }
  }, [id]);

  useEffect(() => {
    // 問い合わせを読み込む（読み込みが終わったら、その結果で表示を変える）
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const save = async () => {
    setSaving(true);
    setMessage('');
    setError('');
    try {
      await saveDoc(`inquiries/${id}`, { status, adminNote });
      setMessage('保存しました。');
      await load();
    } catch (e) {
      setError(`保存できませんでした：${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    setSaving(true);
    setError('');
    try {
      await removeInquiry(id, inquiry?.attachments ?? []);
      navigate('/admin/inquiries', { replace: true });
    } catch (e) {
      setError(`削除できませんでした：${e instanceof Error ? e.message : String(e)}`);
      setSaving(false);
    }
  };

  if (inquiry === undefined && !error) return <Skeleton lines={10} />;

  if (!inquiry) {
    return (
      <div className={styles.page}>
        <Link to="/admin/inquiries">← 問い合わせの一覧へ</Link>
        {error ? <p className={styles.errorBox}>{error}</p> : <p className={styles.notice}>この問い合わせはありません：{id}</p>}
      </div>
    );
  }

  const rows: Array<[string, string]> = [
    ['受付日時', inquiry.createdAt ? formatDateTime(inquiry.createdAt) : '—'],
    ['種類', labelOf(INQUIRY_CATEGORIES, inquiry.category)],
    ['プレイヤー名', inquiry.playerName],
    ['返信先（Discord）', inquiry.replyTo || NONE],
  ];
  if (inquiry.report) {
    rows.push(['対象のプレイヤー名', inquiry.report.targetPlayer], ['違反の内容', inquiry.report.violation || NONE]);
  }
  if (inquiry.category === 'bug') {
    rows.push(
      ['発生条件', inquiry.bug?.conditions || NONE],
      ['再現手順', inquiry.bug?.steps || NONE],
      ['期待した動作', inquiry.bug?.expected || NONE],
      ['実際の動作', inquiry.bug?.actual || NONE],
      ['発生頻度', inquiry.bug?.frequency ? labelOf(BUG_FREQUENCIES, inquiry.bug.frequency) : NONE],
    );
  }
  rows.push(
    ['内容', inquiry.body],
    ['発生日時', inquiry.occurredAt instanceof Date ? formatDateTime(inquiry.occurredAt) : NONE],
    ['発生場所・階層', inquiry.location || NONE],
    ['関係するプレイヤー名', inquiry.relatedPlayers || NONE],
  );

  return (
    <div className={styles.page}>
      <Link to="/admin/inquiries">← 問い合わせの一覧へ</Link>
      <div className={styles.titleRow}>
        <h1 className={styles.title} style={{ overflowWrap: 'anywhere' }}>
          {inquiry.id}
        </h1>
        <InquiryStatusBadge status={inquiry.status} />
      </div>

      {error && <p className={styles.errorBox}>{error}</p>}
      {message && <p className={styles.success}>{message}</p>}

      <section className={styles.fieldset} aria-labelledby="inquiry-content">
        <h2 id="inquiry-content" className={styles.label}>
          届いた内容
        </h2>
        <dl className={styles.detailList}>
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
          <div>
            <dt>画像</dt>
            <dd>
              {attachments.length === 0 && NONE}
              {attachments.length > 0 && (
                <ul className={styles.attachments}>
                  {attachments.map((attachment) => (
                    <li key={attachment.name}>
                      {attachment.url === undefined && <span className={styles.help}>読み込み中…</span>}
                      {attachment.url === null && (
                        <span className={styles.help}>
                          {attachment.name}：{attachment.error ? `表示できませんでした（${attachment.error}）` : '届いていません（送信の途中で失敗した可能性があります）'}
                        </span>
                      )}
                      {attachment.url && (
                        <a href={attachment.url} target="_blank" rel="noopener noreferrer">
                          <img src={attachment.url} alt={`添付画像 ${attachment.name}`} />
                          <span className={styles.help}>{attachment.name}（クリックで原寸）</span>
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </dd>
          </div>
        </dl>
      </section>

      <section className={styles.fieldset} aria-labelledby="inquiry-manage">
        <h2 id="inquiry-manage" className={styles.label}>
          対応
        </h2>
        <label className={styles.field}>
          <span className={styles.label}>対応状況</span>
          <select
            className={styles.input}
            value={status}
            onChange={(event) => setStatus(event.target.value as InquiryStatus)}
            style={{ maxWidth: '16rem' }}
          >
            {INQUIRY_STATUSES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          <span className={styles.label}>管理者用メモ（管理者だけが読めます）</span>
          <textarea
            className={styles.textarea}
            rows={5}
            value={adminNote}
            onChange={(event) => setAdminNote(event.target.value)}
          />
        </label>
        <div className={styles.titleRow} style={{ justifyContent: 'flex-start' }}>
          <button type="button" className="button button--primary" onClick={save} disabled={saving}>
            {saving ? '保存しています…' : '保存する'}
          </button>
          {inquiry.updatedAt && (
            <span className={styles.help}>
              最終更新：{formatDateTime(inquiry.updatedAt)}
              {inquiry.updatedBy ? `（${inquiry.updatedBy}）` : ''}
            </span>
          )}
        </div>
      </section>

      <section className={styles.fieldset} aria-labelledby="inquiry-delete">
        <h2 id="inquiry-delete" className={styles.label}>
          削除
        </h2>
        <p className={styles.help}>迷惑な投稿などを、添付画像ごと消します。元に戻せません。</p>
        {!confirmDelete ? (
          <button type="button" className="button" onClick={() => setConfirmDelete(true)} disabled={saving} style={{ justifySelf: 'start' }}>
            この問い合わせを削除する
          </button>
        ) : (
          <div className={styles.errorBox} style={{ display: 'grid', gap: 'var(--space-3)' }}>
            <p>本当に削除しますか？ {inquiry.id} と添付画像が消えます。</p>
            <div className={styles.titleRow} style={{ justifyContent: 'flex-start' }}>
              <button type="button" className="button" onClick={remove} disabled={saving}>
                削除する
              </button>
              <button type="button" className="button" onClick={() => setConfirmDelete(false)} disabled={saving}>
                やめる
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
