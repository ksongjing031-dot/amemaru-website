import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { Skeleton } from '../components/ui/Skeleton';
import { usePageMeta } from '../lib/usePageMeta';
import { listDocs, newId, readDoc, removeDoc, saveDoc, serverTimestamp, updateMany } from './adminFirebase';
import { Field, validateFields } from './fields';
import { collectionDefOf } from './schema';
import styles from './admin.module.css';

type Obj = Record<string, unknown>;

/** 保存のときに、ほかのデータもそろえる（最新版の切り替え・ルールの最終更新日） */
async function afterSave(collectionPath: string, path: string, data: Obj) {
  if ((collectionPath === 'modpackVersions' || collectionPath === 'modVersions') && data.isLatest === true) {
    const others = (await listDocs(collectionPath)).filter((d) => d.path !== path && d.isLatest === true);
    if (others.length > 0) await updateMany(others.map((d) => ({ path: d.path, data: { isLatest: false } })));
  }
  if (collectionPath === 'ruleSections' && data.status === 'published') {
    await updateMany([{ path: 'siteContent/rulesMeta', data: { lastUpdatedAt: serverTimestamp() } }]);
  }
}

/** 1件の編集（新規作成も） */
export default function DocEditPage() {
  const splat = useParams()['*'] ?? '';
  const location = useLocation();
  const navigate = useNavigate();
  const isNew = location.pathname.startsWith('/admin/new/');
  const collectionPath = isNew ? splat : splat.split('/').slice(0, -1).join('/');
  const def = collectionDefOf(collectionPath);
  usePageMeta(def ? `${def.title}の編集` : '管理画面');

  const [data, setData] = useState<Obj | null>(isNew ? { ...(def?.defaults ?? {}) } : null);
  const [slug, setSlug] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  // 新しく作ったあとは編集の画面に移るので、そこで「保存しました」を出す
  const [message, setMessage] = useState(() => ((location.state as { saved?: boolean } | null)?.saved ? '保存しました。' : ''));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (isNew) return;
    let active = true;
    readDoc(splat).then(
      (doc) => active && setData(doc ?? {}),
      (e: unknown) => active && setErrors([`読み込めませんでした：${e instanceof Error ? e.message : String(e)}`]),
    );
    return () => {
      active = false;
    };
  }, [splat, isNew]);

  if (!def) return <p className={styles.errorBox}>このデータは管理画面で扱えません：{splat}</p>;
  if (!data) return <Skeleton lines={8} />;

  const save = async () => {
    setMessage('');
    const problems = [...validateFields(def.fields, data), ...(def.validateDoc?.(data) ?? [])];
    if (isNew && def.idMode === 'slug' && !/^[a-z0-9][a-z0-9-]*$/.test(slug)) problems.push('「ID」は英小文字・数字・ハイフンで入れてください。');
    setErrors(problems);
    if (problems.length > 0) return;
    setBusy(true);
    try {
      const id = isNew ? (def.idMode === 'slug' ? slug : newId(collectionPath)) : splat.split('/').at(-1)!;
      const path = `${collectionPath}/${id}`;
      if (isNew && def.idMode === 'slug' && (await readDoc(path))) {
        setErrors(['このIDはすでに使われています。']);
        return;
      }
      await saveDoc(path, data, { isNew });
      await afterSave(collectionPath, path, data);
      // 新しく作ったら編集の画面に移る（同じ画面が使い回されるときも、作り直されるときも「保存しました」を出す）
      if (isNew) navigate(`/admin/d/${path}`, { replace: true, state: { saved: true } });
      setMessage('保存しました。');
    } catch (e) {
      setErrors([`保存できませんでした：${e instanceof Error ? e.message : String(e)}`]);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm('削除します。元に戻せません。よろしいですか？')) return;
    setBusy(true);
    try {
      await removeDoc(splat);
      navigate(`/admin/c/${collectionPath}`, { replace: true });
    } catch (e) {
      setErrors([`削除できませんでした：${e instanceof Error ? e.message : String(e)}`]);
      setBusy(false);
    }
  };

  return (
    <div className={styles.page}>
      <Link to={`/admin/c/${collectionPath}`}>← {def.title}の一覧へ</Link>
      <h1 className={styles.title}>
        {def.title}を{isNew ? '作る' : '編集する'}
      </h1>
      {def.help && <p className={styles.notice}>{def.help}</p>}
      <div className={styles.form}>
        {isNew && def.idMode === 'slug' && (
          <div className={styles.field}>
            <label className={styles.label} htmlFor="doc-slug">
              ID（URLになります。英小文字・数字・ハイフン）<span className={styles.required}>必須</span>
            </label>
            <input id="doc-slug" className={styles.input} value={slug} onChange={(e) => setSlug(e.target.value.trim())} />
          </div>
        )}
        {def.fields.map((field) => (
          <Field
            key={field.key}
            field={field}
            value={data[field.key]}
            onChange={(value) => setData((prev) => ({ ...(prev ?? {}), [field.key]: value }))}
            imageFolder={collectionPath.split('/')[0]}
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
          <button type="button" className="button button--primary" disabled={busy} onClick={save}>
            {busy ? '保存中…' : '保存する'}
          </button>
          {!isNew && (
            <button type="button" className={`button ${styles.danger}`} disabled={busy} onClick={remove}>
              削除する
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
