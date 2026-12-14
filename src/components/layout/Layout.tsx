import { Outlet, ScrollRestoration } from 'react-router';
import { BackToTop } from '../ui/BackToTop';
import { Footer } from './Footer';
import { Header } from './Header';
import styles from './Layout.module.css';

/** 公開ページ共通の枠（ヘッダー・本文・フッター） */
export function Layout() {
  return (
    <div className={styles.shell}>
      <a href="#main" className={styles.skipLink}>
        本文へ移動
      </a>
      <Header />
      <main id="main" className={styles.main} tabIndex={-1}>
        <Outlet />
      </main>
      <Footer />
      <BackToTop />
      <ScrollRestoration />
    </div>
  );
}
