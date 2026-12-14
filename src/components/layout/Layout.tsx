import { Outlet, ScrollRestoration } from 'react-router';
import { getSiteContent } from '../../data/api';
import { useData } from '../../data/useData';
import { BackToTop } from '../ui/BackToTop';
import { Footer } from './Footer';
import { Header } from './Header';
import styles from './Layout.module.css';

/** 公開ページ共通の枠（ヘッダー・本文・フッター） */
export function Layout() {
  // フッターの外部リンクとコピーライト（管理画面で登録したもの）
  const site = useData('siteContent/site', () => getSiteContent('site'));
  const settings = site.status === 'success' ? site.data : null;

  return (
    <div className={styles.shell}>
      <a href="#main" className={styles.skipLink}>
        本文へ移動
      </a>
      <Header />
      <main id="main" className={styles.main} tabIndex={-1}>
        <Outlet />
      </main>
      <Footer externalLinks={settings?.externalLinks ?? []} copyright={settings?.copyright} />
      <BackToTop />
      <ScrollRestoration />
    </div>
  );
}
