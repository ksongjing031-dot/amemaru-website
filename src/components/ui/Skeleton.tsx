import styles from './Skeleton.module.css';

interface SkeletonProps {
  /** 行の数 */
  lines?: number;
  /** カードの形にするか */
  variant?: 'text' | 'card';
  /** カードの数（variant が card のとき） */
  count?: number;
}

/** 読み込み中の表示（形だけ先に出す） */
export function Skeleton({ lines = 3, variant = 'text', count = 3 }: SkeletonProps) {
  if (variant === 'card') {
    return (
      <div className={styles.cards} role="status" aria-label="読み込み中">
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className={styles.card}>
            <div className={`${styles.block} ${styles.image}`} />
            <div className={`${styles.block} ${styles.line}`} />
            <div className={`${styles.block} ${styles.line} ${styles.short}`} />
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className={styles.text} role="status" aria-label="読み込み中">
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className={`${styles.block} ${styles.line} ${i === lines - 1 ? styles.short : ''}`} />
      ))}
    </div>
  );
}
