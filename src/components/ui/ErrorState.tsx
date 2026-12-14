import styles from './ErrorState.module.css';

interface ErrorStateProps {
  title?: string;
  message?: string;
  /** 再読み込みの代わりに呼ぶ処理（なければページ全体を再読み込み） */
  onRetry?: () => void;
}

/** 読み込みに失敗したときの表示（再読み込みボタン付き） */
export function ErrorState({
  title = '読み込めませんでした',
  message = '通信が不安定な可能性があります。しばらくしてから、もう一度お試しください。',
  onRetry,
}: ErrorStateProps) {
  return (
    <div className={styles.box} role="alert">
      <p className={styles.title}>{title}</p>
      <p className={styles.message}>{message}</p>
      <button type="button" className="button" onClick={onRetry ?? (() => window.location.reload())}>
        再読み込み
      </button>
    </div>
  );
}
