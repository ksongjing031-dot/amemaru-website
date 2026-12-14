import { useEffect, useRef, type FormEvent, type MouseEvent, type ReactNode } from 'react';
import { Link } from 'react-router';
import {
  BUG_FREQUENCIES,
  countChars,
  INQUIRY_CATEGORIES,
  LIMITS,
  type FormErrors,
  type InquiryForm,
} from '../../data/inquiry';
import { AttachmentPicker } from './AttachmentPicker';
import type { PreparedImage } from './prepareImage';
import styles from './Contact.module.css';

/** 入力の誤りのまとめに出す順番 */
const FIELD_ORDER: Array<keyof FormErrors> = [
  'category',
  'playerName',
  'replyTo',
  'targetPlayer',
  'violation',
  'bugConditions',
  'bugSteps',
  'bugExpected',
  'bugActual',
  'body',
  'occurredAt',
  'location',
  'relatedPlayers',
  'attachments',
  'agreed',
];

interface ContactFormProps {
  form: InquiryForm;
  onChange: <K extends keyof InquiryForm>(key: K, value: InquiryForm[K]) => void;
  /** 表示する誤り（一度「確認する」を押すまでは空） */
  errors: FormErrors;
  /** 「確認する」を押して誤りがあった回数（まとめに移動するため） */
  attempt: number;
  images: PreparedImage[];
  onAddImages: (images: PreparedImage[]) => void;
  onRemoveImage: (key: string) => void;
  /** 「発生場所」の選択肢（null は読み込み中） */
  locations: string[] | null;
  replyToHelp: string;
  honeypot: string;
  onHoneypotChange: (value: string) => void;
  onSubmit: () => void;
}

function describedBy(id: string, help: boolean, error: boolean): string | undefined {
  const ids = [help && `${id}-help`, error && `${id}-error`].filter(Boolean);
  return ids.length > 0 ? ids.join(' ') : undefined;
}

interface FieldProps {
  id: keyof FormErrors;
  label: string;
  required?: boolean;
  help?: ReactNode;
  error?: string;
  children: ReactNode;
  after?: ReactNode;
}

function Field({ id, label, required = false, help, error, children, after }: FieldProps) {
  return (
    <div className={styles.field} id={`field-${id}`}>
      <label htmlFor={`contact-${id}`} className={styles.label}>
        {label}
        {required ? <span className={styles.required}>必須</span> : <span className={styles.optional}>任意</span>}
      </label>
      {help && (
        <p id={`contact-${id}-help`} className={styles.help}>
          {help}
        </p>
      )}
      {children}
      {after}
      {error && (
        <p id={`contact-${id}-error`} className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}

function Counter({ text, max, min }: { text: string; max: number; min?: number }) {
  const length = countChars(text.trim());
  const over = length > max;
  return (
    <p className={`${styles.counter} ${over ? styles.counterOver : ''}`}>
      {length} / {max}文字{min !== undefined && length < min && `（${min}文字以上）`}
    </p>
  );
}

export function ContactForm({
  form,
  onChange,
  errors,
  attempt,
  images,
  onAddImages,
  onRemoveImage,
  locations,
  replyToHelp,
  honeypot,
  onHoneypotChange,
  onSubmit,
}: ContactFormProps) {
  const summaryRef = useRef<HTMLDivElement>(null);
  const errorEntries = FIELD_ORDER.flatMap((key) => (errors[key] ? [[key, errors[key]] as const] : []));

  // 誤りがあったら、誤りのまとめに移動する（読み上げにも伝わる）
  useEffect(() => {
    if (attempt === 0 || !summaryRef.current) return;
    summaryRef.current.focus({ preventScroll: true });
    summaryRef.current.scrollIntoView({ block: 'start' });
  }, [attempt]);

  /** 誤りのまとめのリンク：その欄に移動して、入力できる状態にする */
  const jumpTo = (event: MouseEvent<HTMLAnchorElement>, key: string) => {
    const field = document.getElementById(`field-${key}`);
    if (!field) return;
    event.preventDefault();
    const control = field.querySelector<HTMLElement>('input:not([type=hidden]), textarea, select');
    control?.focus({ preventScroll: true });
    field.scrollIntoView({ block: 'start' });
  };

  const text = (key: keyof InquiryForm) => ({
    id: `contact-${key}`,
    name: key,
    value: form[key] as string,
    'aria-invalid': errors[key] ? true : undefined,
    onChange: (event: { currentTarget: { value: string } }) => onChange(key, event.currentTarget.value as never),
  });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit();
  };

  const isBug = form.category === 'bug';
  const isReport = form.category === 'report';

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      {errorEntries.length > 0 && (
        <div ref={summaryRef} className={styles.summary} tabIndex={-1} role="alert">
          <p className={styles.error}>入力内容を確かめてください（{errorEntries.length}か所）</p>
          <ul>
            {errorEntries.map(([key, message]) => (
              <li key={key}>
                <a href={`#field-${key}`} onClick={(event) => jumpTo(event, key)}>
                  {message}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      <fieldset className={styles.group} id="field-category">
        <legend className={`${styles.groupTitle} ${styles.label}`}>
          お問い合わせの種類<span className={styles.required}>必須</span>
        </legend>
        <div className={styles.field}>
          <div className={styles.choices}>
            {INQUIRY_CATEGORIES.map((category) => (
              <label key={category.id} className={styles.choice}>
                <input
                  type="radio"
                  name="category"
                  value={category.id}
                  checked={form.category === category.id}
                  onChange={() => onChange('category', category.id)}
                  aria-invalid={errors.category ? true : undefined}
                  aria-describedby={errors.category ? 'contact-category-error' : undefined}
                />
                <span>{category.label}</span>
              </label>
            ))}
          </div>
          {errors.category && (
            <p id="contact-category-error" className={styles.error}>
              {errors.category}
            </p>
          )}
        </div>
      </fieldset>

      <fieldset className={styles.group}>
        <legend className={styles.groupTitle}>あなたについて</legend>
        <Field
          id="playerName"
          label="プレイヤー名"
          required
          help="Minecraft のID（英数字とアンダースコア、3〜16文字）"
          error={errors.playerName}
        >
          <input
            {...text('playerName')}
            className={styles.control}
            autoComplete="username"
            spellCheck={false}
            maxLength={32}
            aria-describedby={describedBy('contact-playerName', true, Boolean(errors.playerName))}
          />
        </Field>
        <Field id="replyTo" label="返信先（Discord のユーザー名）" help={replyToHelp} error={errors.replyTo}>
          <input
            {...text('replyTo')}
            className={styles.control}
            autoComplete="off"
            spellCheck={false}
            maxLength={LIMITS.replyTo + 10}
            aria-describedby={describedBy('contact-replyTo', true, Boolean(errors.replyTo))}
          />
        </Field>
      </fieldset>

      <fieldset className={styles.group}>
        <legend className={styles.groupTitle}>内容</legend>

        {isReport && (
          <>
            <Field
              id="targetPlayer"
              label="対象のプレイヤー名"
              required
              help="報告したい相手の Minecraft のID"
              error={errors.targetPlayer}
            >
              <input
                {...text('targetPlayer')}
                className={styles.control}
                autoComplete="off"
                spellCheck={false}
                maxLength={32}
                aria-describedby={describedBy('contact-targetPlayer', true, Boolean(errors.targetPlayer))}
              />
            </Field>
            <Field id="violation" label="違反の内容" help="例：暴言、チートの使用、バグの悪用" error={errors.violation}>
              <input
                {...text('violation')}
                className={styles.control}
                aria-describedby={describedBy('contact-violation', true, Boolean(errors.violation))}
              />
            </Field>
          </>
        )}

        {isBug && (
          <>
            <Field id="bugConditions" label="発生条件" help="例：パーティを組んでいるとき、特定の階に入ったとき" error={errors.bugConditions}>
              <textarea
                {...text('bugConditions')}
                className={styles.control}
                rows={2}
                aria-describedby={describedBy('contact-bugConditions', true, Boolean(errors.bugConditions))}
              />
            </Field>
            <Field id="bugSteps" label="再現手順" help="同じことが起きる手順を、番号を付けて書いてください。" error={errors.bugSteps}>
              <textarea
                {...text('bugSteps')}
                className={styles.control}
                rows={4}
                placeholder={'1. \n2. \n3. '}
                aria-describedby={describedBy('contact-bugSteps', true, Boolean(errors.bugSteps))}
              />
            </Field>
            <Field id="bugExpected" label="期待した動作" error={errors.bugExpected}>
              <textarea
                {...text('bugExpected')}
                className={styles.control}
                rows={2}
                aria-describedby={describedBy('contact-bugExpected', false, Boolean(errors.bugExpected))}
              />
            </Field>
            <Field id="bugActual" label="実際の動作" error={errors.bugActual}>
              <textarea
                {...text('bugActual')}
                className={styles.control}
                rows={2}
                aria-describedby={describedBy('contact-bugActual', false, Boolean(errors.bugActual))}
              />
            </Field>
            <fieldset className={styles.field} id="field-bugFrequency">
              <legend className={styles.label}>
                発生頻度<span className={styles.optional}>任意</span>
              </legend>
              <div className={styles.choices}>
                {BUG_FREQUENCIES.map((frequency) => (
                  <label key={frequency.id} className={styles.choice}>
                    <input
                      type="radio"
                      name="bugFrequency"
                      value={frequency.id}
                      checked={form.bugFrequency === frequency.id}
                      onChange={() => onChange('bugFrequency', frequency.id)}
                    />
                    <span>{frequency.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </>
        )}

        <Field
          id="body"
          label="内容"
          required
          help={isReport ? 'いつ・どこで・何があったかを書いてください。' : 'できるだけ具体的に書いてください。'}
          error={errors.body}
          after={<Counter text={form.body} max={LIMITS.bodyMax} min={LIMITS.bodyMin} />}
        >
          <textarea
            {...text('body')}
            className={styles.control}
            rows={8}
            aria-describedby={describedBy('contact-body', true, Boolean(errors.body))}
          />
        </Field>

        <Field id="occurredAt" label="発生日時" help="わかる範囲で（日本時間）" error={errors.occurredAt}>
          <input
            {...text('occurredAt')}
            type="datetime-local"
            className={styles.control}
            aria-describedby={describedBy('contact-occurredAt', true, Boolean(errors.occurredAt))}
          />
        </Field>

        <Field
          id="location"
          label="発生場所・階層"
          help={locations === null ? '選択肢を読み込んでいます…' : undefined}
          error={errors.location}
        >
          <select
            {...text('location')}
            className={styles.control}
            aria-describedby={describedBy('contact-location', locations === null, Boolean(errors.location))}
          >
            <option value="">選んでください</option>
            {(locations ?? []).map((location) => (
              <option key={location} value={location}>
                {location}
              </option>
            ))}
          </select>
        </Field>

        <Field
          id="relatedPlayers"
          label="関係するプレイヤー名"
          help="複数いるときは「、」で区切ってください。"
          error={errors.relatedPlayers}
        >
          <input
            {...text('relatedPlayers')}
            className={styles.control}
            autoComplete="off"
            spellCheck={false}
            aria-describedby={describedBy('contact-relatedPlayers', true, Boolean(errors.relatedPlayers))}
          />
        </Field>
      </fieldset>

      <div className={styles.group}>
        <AttachmentPicker
          id="attachments"
          label={isReport ? '証拠画像' : 'スクリーンショット'}
          images={images}
          onAdd={onAddImages}
          onRemove={onRemoveImage}
        />
      </div>

      {/* ロボット対策：人には見えない欄。入力があれば送らない */}
      <div className={styles.honeypot} aria-hidden="true">
        <label>
          この欄は空のままにしてください
          <input
            type="text"
            name="amemaru_website_url"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(event) => onHoneypotChange(event.currentTarget.value)}
          />
        </label>
      </div>

      <div className={styles.field} id="field-agreed">
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={form.agreed}
            onChange={(event) => onChange('agreed', event.currentTarget.checked)}
            aria-invalid={errors.agreed ? true : undefined}
            aria-describedby={errors.agreed ? 'contact-agreed-error' : undefined}
          />
          <span>
            <Link to="/privacy" target="_blank" rel="noopener">
              プライバシーポリシー
            </Link>
            （新しいタブで開きます）に同意します
            <span className={styles.required} style={{ marginLeft: 'var(--space-2)' }}>
              必須
            </span>
          </span>
        </label>
        {errors.agreed && (
          <p id="contact-agreed-error" className={styles.error}>
            {errors.agreed}
          </p>
        )}
      </div>

      <div className={styles.actions}>
        <button type="submit" className="button button--primary">
          入力内容を確認する
        </button>
      </div>
    </form>
  );
}
