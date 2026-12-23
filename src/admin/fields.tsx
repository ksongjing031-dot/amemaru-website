import { useId, useState } from 'react';
import { Markdown } from '../components/ui/Markdown';
import { uploadPublicImage, validateImage } from './adminFirebase';
import type { FieldDef } from './schema';
import styles from './admin.module.css';

type Value = unknown;
type Obj = Record<string, unknown>;

/** Date → datetime-local の値（日本時間） */
export function toLocalInput(value: unknown): string {
  if (!(value instanceof Date)) return '';
  const jst = new Date(value.getTime() + 9 * 60 * 60 * 1000);
  return jst.toISOString().slice(0, 16);
}

/** datetime-local の値（日本時間）→ Date */
export function fromLocalInput(value: string): Date | null {
  if (!value) return null;
  const date = new Date(`${value}:00+09:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** 入力の確認。問題があれば、その文を返す */
export function validateFields(fields: FieldDef[], data: Obj): string[] {
  const errors: string[] = [];
  for (const field of fields) {
    const value = data[field.key];
    const empty = value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0);
    if (field.required && empty) errors.push(`「${field.label}」を入力してください。`);
    if (!empty && field.validate) {
      const message = field.validate(value);
      if (message) errors.push(`「${field.label}」：${message}`);
    }
  }
  return errors;
}

interface FieldProps {
  field: FieldDef;
  value: Value;
  onChange: (value: Value) => void;
  /** 画像を置くフォルダ */
  imageFolder: string;
}

export function Field({ field, value, onChange, imageFolder }: FieldProps) {
  const id = useId();
  const label = (
    <label htmlFor={id} className={styles.label}>
      {field.label}
      {field.required && <span className={styles.required}>必須</span>}
    </label>
  );
  const help = field.help && <p className={styles.help}>{field.help}</p>;

  switch (field.type) {
    case 'text':
    case 'url':
      return (
        <div className={styles.field}>
          {label}
          <input
            id={id}
            type={field.type === 'url' ? 'url' : 'text'}
            className={styles.input}
            value={String(value ?? '')}
            readOnly={field.readOnly}
            onChange={(e) => onChange(e.target.value)}
          />
          {help}
        </div>
      );
    case 'textarea':
      return (
        <div className={styles.field}>
          {label}
          <textarea id={id} className={styles.textarea} rows={3} value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} />
          {help}
        </div>
      );
    case 'markdown':
      return (
        <div className={styles.field}>
          {label}
          <div className={styles.markdownEditor}>
            <textarea id={id} className={styles.textarea} rows={10} value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} />
            <div className={styles.preview} aria-label={`${field.label}のプレビュー`}>
              {value ? <Markdown source={String(value)} /> : <p className={styles.help}>プレビュー</p>}
            </div>
          </div>
          <p className={styles.help}>Markdown で書けます（**太字**、- 箇条書き、[リンク](https://…)、## 見出し）。{field.help}</p>
        </div>
      );
    case 'number':
      return (
        <div className={styles.field}>
          {label}
          <input
            id={id}
            type="number"
            className={styles.input}
            value={value === null || value === undefined ? '' : String(value)}
            onChange={(e) => onChange(e.target.value === '' ? (field.nullable ? null : 0) : Number(e.target.value))}
          />
          {help}
        </div>
      );
    case 'select':
      return (
        <div className={styles.field}>
          {label}
          <select id={id} className={styles.input} value={String(value ?? '')} onChange={(e) => onChange(e.target.value)}>
            {(field.options ?? []).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          {help}
        </div>
      );
    case 'multiselect': {
      const selected = Array.isArray(value) ? (value as string[]) : [];
      return (
        <fieldset className={styles.fieldset}>
          <legend className={styles.label}>{field.label}</legend>
          <div className={styles.checks}>
            {(field.options ?? []).map((o) => (
              <label key={o.value} className={styles.check}>
                <input
                  type="checkbox"
                  checked={selected.includes(o.value)}
                  onChange={(e) => onChange(e.target.checked ? [...selected, o.value] : selected.filter((v) => v !== o.value))}
                />
                {o.label}
              </label>
            ))}
          </div>
          {help}
        </fieldset>
      );
    }
    case 'checkbox':
      return (
        <div className={styles.field}>
          <label className={styles.check}>
            <input id={id} type="checkbox" checked={value === true} onChange={(e) => onChange(e.target.checked)} />
            {field.label}
          </label>
          {help}
        </div>
      );
    case 'datetime':
      return (
        <div className={styles.field}>
          {label}
          <input
            id={id}
            type="datetime-local"
            className={styles.input}
            value={toLocalInput(value)}
            onChange={(e) => onChange(fromLocalInput(e.target.value))}
          />
          <p className={styles.help}>日本時間で入力します。{field.help}</p>
        </div>
      );
    case 'date':
    case 'time':
      return (
        <div className={styles.field}>
          {label}
          <input
            id={id}
            type={field.type}
            className={styles.input}
            value={String(value ?? '')}
            onChange={(e) => onChange(e.target.value === '' ? null : e.target.value)}
          />
          {help}
        </div>
      );
    case 'image':
      return <ImageField id={id} field={field} value={String(value ?? '')} onChange={onChange} folder={imageFolder} />;
    case 'strings': {
      const list = Array.isArray(value) ? (value as string[]) : [];
      return (
        <div className={styles.field}>
          {label}
          <textarea
            id={id}
            className={styles.textarea}
            rows={Math.max(3, list.length + 1)}
            value={list.join('\n')}
            onChange={(e) => onChange(e.target.value.split('\n'))}
            onBlur={(e) => onChange(e.target.value.split('\n').map((s) => s.trim()).filter(Boolean))}
          />
          <p className={styles.help}>1行に1つずつ書きます。{field.help}</p>
        </div>
      );
    }
    case 'object': {
      const obj = value && typeof value === 'object' ? (value as Obj) : {};
      return (
        <fieldset className={styles.fieldset}>
          <legend className={styles.label}>{field.label}</legend>
          {(field.fields ?? []).map((sub) => (
            <Field key={sub.key} field={sub} value={obj[sub.key]} onChange={(v) => onChange({ ...obj, [sub.key]: v })} imageFolder={imageFolder} />
          ))}
        </fieldset>
      );
    }
    case 'objects': {
      const list = Array.isArray(value) ? (value as Obj[]) : [];
      const update = (index: number, next: Obj) => onChange(list.map((item, i) => (i === index ? next : item)));
      const move = (index: number, delta: number) => {
        const next = [...list];
        const [item] = next.splice(index, 1);
        next.splice(index + delta, 0, item);
        onChange(next);
      };
      return (
        <fieldset className={styles.fieldset}>
          <legend className={styles.label}>{field.label}</legend>
          {field.help && <p className={styles.help}>{field.help}</p>}
          {list.map((item, index) => (
            <div key={index} className={styles.objectItem}>
              <div className={styles.objectBar}>
                <span>{index + 1}</span>
                <button type="button" className={styles.small} disabled={index === 0} onClick={() => move(index, -1)}>
                  上へ
                </button>
                <button type="button" className={styles.small} disabled={index === list.length - 1} onClick={() => move(index, 1)}>
                  下へ
                </button>
                <button type="button" className={`${styles.small} ${styles.danger}`} onClick={() => onChange(list.filter((_, i) => i !== index))}>
                  削除
                </button>
              </div>
              {(field.fields ?? []).map((sub) => (
                <Field key={sub.key} field={sub} value={item[sub.key]} onChange={(v) => update(index, { ...item, [sub.key]: v })} imageFolder={imageFolder} />
              ))}
            </div>
          ))}
          <button type="button" className="button" onClick={() => onChange([...list, {}])}>
            ＋ 追加
          </button>
        </fieldset>
      );
    }
  }
}

function ImageField({
  id,
  field,
  value,
  onChange,
  folder,
}: {
  id: string;
  field: FieldDef;
  value: string;
  onChange: (value: Value) => void;
  folder: string;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const choose = (selected: File | undefined) => {
    setMessage('');
    if (!selected) return;
    const error = validateImage(selected);
    if (error) {
      setMessage(error);
      return;
    }
    setFile(selected);
    setPreview(URL.createObjectURL(selected));
  };

  const upload = async () => {
    if (!file) return;
    setBusy(true);
    try {
      onChange(await uploadPublicImage(file, folder));
      setFile(null);
      setPreview(null);
      setMessage('アップロードしました。保存すると反映されます。');
    } catch (error) {
      setMessage(`アップロードできませんでした：${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {field.label}
      </label>
      <div className={styles.imageRow}>
        {(preview || value) && <img src={preview ?? value} alt="" className={styles.thumb} />}
        <div className={styles.imageControls}>
          <input id={id} type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => choose(e.target.files?.[0])} />
          {file && (
            <button type="button" className="button button--primary" disabled={busy} onClick={upload}>
              {busy ? 'アップロード中…' : 'この画像をアップロード'}
            </button>
          )}
          {value && !file && (
            <button type="button" className={`${styles.small} ${styles.danger}`} onClick={() => onChange('')}>
              画像を外す
            </button>
          )}
        </div>
      </div>
      {message && <p className={styles.help}>{message}</p>}
      <p className={styles.help}>PNG・JPEG・WebP・GIF、10MBまで。選ぶとプレビューが出ます。</p>
    </div>
  );
}
