import { Link, useLocation } from 'react-router';
import { ContactSteps } from '../components/contact/ContactSteps';
import { CopyButton } from '../components/ui/CopyButton';
import { PageHeader } from '../components/ui/PageHeader';
import { INQUIRY_ID_PATTERN } from '../data/inquiry';
import { SEND_RESULT_KEY, type SendResult } from '../data/inquirySender';
import { safeSession } from '../lib/text';
import { usePageMeta } from '../lib/usePageMeta';
import styles from '../components/contact/Contact.module.css';
import pageStyles from './page.module.css';

function isSendResult(value: unknown): value is SendResult {
  const result = value as Partial<SendResult> | null;
  return typeof result?.id === 'string' && INQUIRY_ID_PATTERN.test(result.id) && typeof result.failedUploads === 'number';
}

/** 送った直後の結果（再読み込みしても、同じタブなら表示を残す） */
function readResult(state: unknown): SendResult | null {
  if (isSendResult(state)) return state;
  try {
    const saved: unknown = JSON.parse(safeSession.get(SEND_RESULT_KEY) ?? 'null');
    return isSendResult(saved) ? saved : null;
  } catch {
    return null;
  }
}

export default function ContactCompletePage() {
  usePageMeta('送信完了｜お問い合わせ');
  const location = useLocation();
  const result = readResult(location.state);

  return (
    <>
      <PageHeader en="CONTACT" title="お問い合わせ" />
      <div className={`container ${pageStyles.body}`}>
        <div className={styles.form}>
          <ContactSteps current={3} />
          {result ? (
            <>
              <div className={styles.group}>
                <h2 className={styles.groupTitle} style={{ padding: 0 }}>
                  お問い合わせを受け付けました
                </h2>
                <div className={styles.idBox}>
                  <span className={styles.idLabel}>お問い合わせ番号</span>
                  <span className={styles.id}>{result.id}</span>
                  <CopyButton text={result.id} label="番号をコピー" />
                </div>
                <p>
                  この番号は、運営とのやり取りや、同じ件について追加で連絡するときに使います。
                  スクリーンショットを撮るなどして、控えておいてください。
                </p>
                <p className={styles.help}>
                  送った内容は、あとから見直すことができません（運営だけが読めます）。
                </p>
              </div>
              {result.failedUploads > 0 && (
                <p className={styles.notice} role="alert">
                  画像のうち {result.failedUploads} 枚を送れませんでした。お問い合わせ自体は受け付けています。
                  画像が必要なときは、お問い合わせ番号を本文に書いて、もう一度お問い合わせください。
                </p>
              )}
            </>
          ) : (
            <div className={styles.group}>
              <p>お問い合わせ番号は、送信した直後にだけ表示されます。</p>
            </div>
          )}
          <div className={styles.actions}>
            <Link to="/" className="button">
              HOME へ
            </Link>
            <Link to="/contact" className="button">
              別のお問い合わせをする
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
