import { useEffect, useState } from 'react';
import styles from './BackToTop.module.css';

/** 「ページ上部へ戻る」ボタン（下へスクロールしたときだけ出す） */
export function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 600);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const toTop = () => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    document.getElementById('main')?.focus({ preventScroll: true });
  };

  return (
    <button
      type="button"
      className={styles.button}
      data-visible={visible}
      onClick={toTop}
      tabIndex={visible ? 0 : -1}
      aria-hidden={!visible}
    >
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        <path d="M8 3l5 5h-3v5H6V8H3z" fill="currentColor" shapeRendering="crispEdges" />
      </svg>
      <span className="visually-hidden">ページ上部へ戻る</span>
    </button>
  );
}
