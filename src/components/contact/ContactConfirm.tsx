import { useEffect, useRef } from 'react';
import { BUG_FREQUENCIES, INQUIRY_CATEGORIES, labelOf, parseJstDateTime, type InquiryForm } from '../../data/inquiry';
import { formatDateTime } from '../../lib/date';
import type { PreparedImage } from './prepareImage';
import styles from './Contact.module.css';

interface ContactConfirmProps {
  form: InquiryForm;
  images: PreparedImage[];
  sending: boolean;
  sendError: string | null;
  /** 続けて送るまでに待つ秒数（0 なら送れる） */
  waitSeconds: number;
  onBack: () => void;
  onSend: () => void;
}

const EMPTY = '（未入力）';

export function ContactConfirm({ form, images, sending, sendError, waitSeconds, onBack, onSend }: ContactConfirmProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  // 確認画面に切り替わったことを、読み上げにも伝える
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const occurredAt = parseJstDateTime(form.occurredAt);
  const rows: Array<[string, string]> = [
    ['お問い合わせの種類', labelOf(INQUIRY_CATEGORIES, form.category)],
    ['プレイヤー名', form.playerName.trim()],
    ['返信先（Discord のユーザー名）', form.replyTo.trim() || EMPTY],
  ];
  if (form.category === 'report') {
    rows.push(['対象のプレイヤー名', form.targetPlayer.trim()], ['違反の内容', form.violation.trim() || EMPTY]);
  }
  if (form.category === 'bug') {
    rows.push(
      ['発生条件', form.bugConditions.trim() || EMPTY],
      ['再現手順', form.bugSteps.trim() || EMPTY],
      ['期待した動作', form.bugExpected.trim() || EMPTY],
      ['実際の動作', form.bugActual.trim() || EMPTY],
      ['発生頻度', form.bugFrequency ? labelOf(BUG_FREQUENCIES, form.bugFrequency) : EMPTY],
    );
  }
  rows.push(
    ['内容', form.body.trim()],
    ['発生日時', occurredAt ? `${formatDateTime(occurredAt)}（日本時間）` : EMPTY],
    ['発生場所・階層', form.location || EMPTY],
    ['関係するプレイヤー名', form.relatedPlayers.trim() || EMPTY],
  );

  const imageLabel = form.category === 'report' ? '証拠画像' : 'スクリーンショット';

  return (
    <div className={styles.form}>
      <div className={styles.group}>
        <h2 ref={headingRef} tabIndex={-1} className={styles.groupTitle} style={{ padding: 0 }}>
          入力内容の確認
        </h2>
        <p>この内容で送信します。よろしければ「送信する」を押してください。</p>
        <dl className={styles.confirmList}>
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
          <div>
            <dt>{imageLabel}</dt>
            <dd>
              {images.length === 0 ? (
                EMPTY
              ) : (
                <ul className={styles.thumbs}>
                  {images.map((image, i) => (
                    <li key={image.key} className={styles.thumb}>
                      <img src={image.previewUrl} alt={`${i + 1}枚目の画像：${image.name}`} />
                      <span className={styles.thumbName}>{i + 1}枚目</span>
                    </li>
                  ))}
                </ul>
              )}
            </dd>
          </div>
        </dl>
      </div>

      <div aria-live="polite">
        {waitSeconds > 0 && (
          <p className={styles.notice}>
            続けて送信するには、あと {waitSeconds} 秒お待ちください（同じ内容の重複を防ぐため）。
          </p>
        )}
        {sendError && (
          <p className={styles.summary} role="alert">
            <span className={styles.error}>{sendError}</span>
          </p>
        )}
        {sending && <p className={styles.help}>送信しています…（画面を閉じずにお待ちください）</p>}
      </div>

      <div className={styles.actions}>
        <button type="button" className="button" onClick={onBack} disabled={sending}>
          戻って直す
        </button>
        <button
          type="button"
          className="button button--primary"
          onClick={onSend}
          disabled={sending || waitSeconds > 0}
        >
          {sending ? '送信しています…' : '送信する'}
        </button>
      </div>
    </div>
  );
}
