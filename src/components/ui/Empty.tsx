import type { ReactNode } from 'react';
import styles from './Empty.module.css';

interface EmptyProps {
  /** 大きく出す文字（初期値：準備中） */
  title?: string;
  /** 補足の文 */
  message?: ReactNode;
  /** 小さく出すか（項目の中で使うとき） */
  compact?: boolean;
}

/** データが未登録のときの「準備中」表示 */
export function Empty({ title = '準備中', message, compact = false }: EmptyProps) {
  if (compact) {
    return <span className={styles.inline}>{title}</span>;
  }
  return (
    <div className={styles.box} role="status">
      <SealIcon />
      <p className={styles.title}>{title}</p>
      {message && <p className={styles.message}>{message}</p>}
    </div>
  );
}

/** 封印の紋（準備中の飾り） */
function SealIcon() {
  return (
    <svg className={styles.icon} width="56" height="56" viewBox="0 0 56 56" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth="1.5">
        <rect x="10" y="10" width="36" height="36" transform="rotate(45 28 28)" />
        <rect x="16" y="16" width="24" height="24" />
        <circle cx="28" cy="28" r="6" />
      </g>
      <path d="M28 4v8M28 44v8M4 28h8M44 28h8" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
