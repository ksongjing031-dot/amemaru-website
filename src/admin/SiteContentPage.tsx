import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { Skeleton } from '../components/ui/Skeleton';
import { formatDateTime } from '../lib/date';
import { usePageMeta } from '../lib/usePageMeta';
import { readDoc, saveDoc, serverTimestamp, updateMany } from './adminFirebase';
import { Field, validateFields } from './fields';
import { SITE_CONTENTS } from './schema';
import styles from './admin.module.css';

type Obj = Record<string, unknown>;
const META_KEYS = ['id', 'path', 'createdAt', 'updatedAt', 'updatedBy', 'publishedAt', 'publishedBy'];
const strip = (data: Obj) => Object.fromEntries(Object.entries(data).filter(([key]) => !META_KEYS.includes(key)));

/**
 * 1ページ1ドキュメントの内容の編集。
 * 下書き（siteContentDrafts）に保存し、「公開する」で公開版（siteContent）にコピーする。
 * 日程設定とサイト全体の設定は、下書きなしで直接保存する。
 */
export default function SiteContentPage() {
  const { name = '' } = useParams();
  const def = SITE_CONTENTS[name];
  usePageMeta(def ? `${def.title}の編集` : '管理画面');
  const [data, setData] = useState<Obj | null>(null);
  const [published, setPublished] = useState<Obj | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!def) return;
    let active = true;
    Promise.all([def.drafts ? readDoc(`siteContentDrafts/${name}`) : Promise.resolve(null), readDoc(`siteContent/${name}`)]).then(
      ([draft, live]) => {
        if (!active) return;
        setPublished(live);
        setData(draft ?? live ?? {});
      },
      (e: unknown) => active && setErrors([`読み込めませんでした：${e instanceof Error ? e.message : String(e)}`]),
    );
    return () => {
      active = false;
    };
  }, [name, def]);

  if (!def) return <p className={styles.errorBox}>この内容は管理画面で扱えません：{name}</p>;
  if (!data) return <Skeleton lines={8} />;

  const check = () => {
    const problems = validateFields(def.fields, data);
    setErrors(problems);
    setMessage('');
    return problems.length === 0;
  };

  const run = async (task: () => Promise<void>, done: string) => {
    setBusy(true);
    try {
      await task();
      setMessage(done);
    } catch (e) {
      setErrors([`保存できませんでした：${e instanceof Error ? e.message : String(e)}`]);
    } finally {
      setBusy(false);
    }
  };

  const saveDraft = () => check() && run(() => saveDoc(`siteContentDrafts/${name}`, strip(data)), '下書きを保存しました（まだ公開されていません）。');

  const publish = () => {
    if (!check()) return;
    if (def.drafts && !window.confirm('この内容をサイトに公開します。よろしいですか？')) return;
    run(async () => {
      const content = strip(data);
      if (def.drafts) await saveDoc(`siteContentDrafts/${name}`, content);
      await updateMany([{ path: `siteContent/${name}`, data: { ...content, publishedAt: serverTimestamp() } }]);
      if (name === 'penalties') await updateMany([{ path: 'siteContent/rulesMeta', data: { lastUpdatedAt: serverTimestamp() } }]);
      setPublished({ ...content, updatedAt: new Date() });
    }, def.drafts ? '公開しました。サイトに反映されています（表示まで数分かかることがあります）。' : '保存しました。サイトに反映されています。');
  };

  return (
    <div className={styles.page}>
      <Link to="/admin">← 管理画面のトップへ</Link>
      <div className={styles.titleRow}>
        <h1 className={styles.title}>{def.title}</h1>
        <a href={def.viewPath} target="_blank" rel="noreferrer">
          公開中のページを見る
        </a>
      </div>
      {def.help && <p className={styles.notice}>{def.help}</p>}
      {def.drafts && (
        <p className={styles.help}>
          公開版：
          {published
            ? `あり（最終更新 ${published.updatedAt instanceof Date ? formatDateTime(published.updatedAt) : '—'}）`
            : 'まだ公開されていません（サイトには「準備中」と表示されます）'}
        </p>
      )}
      <div className={styles.form}>
        {def.fields.map((field) => (
          <Field
            key={field.key}
            field={field}
            value={data[field.key]}
            onChange={(value) => setData((prev) => ({ ...(prev ?? {}), [field.key]: value }))}
            imageFolder={`site-${name}`}
          />
        ))}
        {errors.length > 0 && (
          <div className={styles.errorBox} role="alert">
            {errors.map((e) => (
              <p key={e}>{e}</p>
            ))}
          </div>
        )}
        {message && (
          <p className={styles.success} role="status">
            {message}
          </p>
        )}
        <div className={styles.actions}>
          {def.drafts && (
            <button type="button" className="button" disabled={busy} onClick={saveDraft}>
              下書きを保存
            </button>
          )}
          <button type="button" className="button button--primary" disabled={busy} onClick={publish}>
            {def.drafts ? '公開する' : '保存する（すぐ反映）'}
          </button>
        </div>
      </div>
    </div>
  );
}
