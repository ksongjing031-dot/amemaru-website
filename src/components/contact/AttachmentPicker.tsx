import { useState, type ChangeEvent } from 'react';
import { LIMITS } from '../../data/inquiry';
import { prepareImage, type PreparedImage } from './prepareImage';
import styles from './Contact.module.css';

interface AttachmentPickerProps {
  id: string;
  /** 見出し（スクリーンショット／証拠画像） */
  label: string;
  images: PreparedImage[];
  onAdd: (images: PreparedImage[]) => void;
  onRemove: (key: string) => void;
}

/** 画像を3枚まで選ぶ欄（プレビュー付き） */
export function AttachmentPicker({ id, label, images, onAdd, onRemove }: AttachmentPickerProps) {
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const remaining = LIMITS.attachments - images.length;

  const handleChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const files = Array.from(input.files ?? []);
    // 同じ画像をもう一度選べるように、選んだ内容を空に戻す
    input.value = '';
    if (files.length === 0) return;

    const messages: string[] = [];
    if (files.length > remaining) {
      messages.push(`画像は${LIMITS.attachments}枚までです。最初の${remaining}枚だけを追加しました。`);
    }
    setBusy(true);
    const results = await Promise.all(files.slice(0, remaining).map(prepareImage));
    setBusy(false);
    const added: PreparedImage[] = [];
    for (const result of results) {
      if (result.ok) added.push(result.image);
      else messages.push(result.error);
    }
    setErrors(messages);
    if (added.length > 0) onAdd(added);
  };

  return (
    <fieldset className={styles.field} id={`field-${id}`}>
      <legend className={styles.label}>
        {label}
        <span className={styles.optional}>任意</span>
      </legend>
      <p id={`${id}-help`} className={styles.help}>
        PNG・JPEG・WebP・GIF の画像を、{LIMITS.attachments}枚まで送れます。1枚 5MB を超える画像は、自動で縮小して送ります。
      </p>

      {images.length > 0 && (
        <ul className={styles.thumbs}>
          {images.map((image, i) => (
            <li key={image.key} className={styles.thumb}>
              <img src={image.previewUrl} alt={`${i + 1}枚目の画像：${image.name}`} />
              <span className={styles.thumbName}>
                {i + 1}枚目{image.resized && '（縮小して送ります）'}
              </span>
              <button
                type="button"
                className={`button ${styles.smallButton}`}
                onClick={() => onRemove(image.key)}
                aria-label={`${i + 1}枚目の画像を外す`}
              >
                外す
              </button>
            </li>
          ))}
        </ul>
      )}

      {remaining > 0 && (
        <label className={`button ${styles.fileButton}`}>
          {images.length === 0 ? '画像を選ぶ' : `画像を追加する（あと${remaining}枚）`}
          <input
            id={id}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            multiple
            className="visually-hidden"
            aria-describedby={`${id}-help`}
            onChange={handleChange}
            disabled={busy}
          />
        </label>
      )}

      <div aria-live="polite">
        {busy && <p className={styles.help}>画像を確かめています…</p>}
        {errors.map((message) => (
          <p key={message} className={styles.error}>
            {message}
          </p>
        ))}
      </div>
    </fieldset>
  );
}
