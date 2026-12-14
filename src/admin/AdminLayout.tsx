import { useEffect } from 'react';
import { Link, Outlet } from 'react-router';
import { Logo } from '../components/layout/Logo';
import styles from './AdminLayout.module.css';

/**
 * 管理画面の枠。公開ページとは別のファイルとして読み込まれる。
 * ログインと管理者の確認はフェーズ4で作る。
 */
export function AdminLayout() {
  // 管理画面は検索結果に出さない
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.append(meta);
    return () => meta.remove();
  }, []);

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <Link to="/admin" className={styles.brand}>
          <Logo />
          <span className={styles.label}>管理画面</span>
        </Link>
        <Link to="/" className={styles.siteLink}>
          サイトを見る
        </Link>
      </header>
      <main id="main" className={styles.main}>
        <Outlet />
      </main>
    </div>
  );
}
