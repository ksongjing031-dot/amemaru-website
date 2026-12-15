import { INQUIRY_STATUSES, labelOf } from '../data/inquiry';
import styles from './admin.module.css';

const STATUS_CLASS: Record<string, string> = {
  new: styles.statusHidden,
  in_progress: styles.statusScheduled,
  resolved: styles.statusPublished,
  no_action: styles.statusDraft,
};

/** 問い合わせの対応状況（未対応・対応中・対応済み・対応不要） */
export function InquiryStatusBadge({ status }: { status: string }) {
  return (
    <span className={`${styles.status} ${STATUS_CLASS[status] ?? styles.statusDraft}`}>
      {labelOf(INQUIRY_STATUSES, status)}
    </span>
  );
}
