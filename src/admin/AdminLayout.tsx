import { useEffect } from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router';
import { Logo } from '../components/layout/Logo';
import { Skeleton } from '../components/ui/Skeleton';
import { signOutAdmin } from './adminFirebase';
import { AdminAuthProvider, useAdmin } from './AdminAuth';
import styles from './AdminLayout.module.css';

/** 管理画面の枠。管理者でなければログイン画面に戻す（最終的な防御は Security Rules） */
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
    <AdminAuthProvider>
      <AdminShell />
    </AdminAuthProvider>
  );
}

function AdminShell() {
  const state = useAdmin();
  const location = useLocation();
  const onLogin = location.pathname.startsWith('/admin/login');

  if (state.status === 'loading') {
    return (
      <div className={styles.shell}>
        <main className={styles.main}>
          <Skeleton lines={4} />
        </main>
      </div>
    );
  }
  if (state.status !== 'admin' && !onLogin) return <Navigate to="/admin/login" replace />;

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <Link to="/admin" className={styles.brand}>
          <Logo />
          <span className={styles.label}>管理画面</span>
        </Link>
        <div className={styles.headerRight}>
          {state.status === 'admin' && (
            <>
              <span className={styles.user}>{state.user.email}</span>
              <button type="button" className={styles.logout} onClick={() => signOutAdmin()}>
                ログアウト
              </button>
            </>
          )}
          <Link to="/" className={styles.siteLink}>
            サイトを見る
          </Link>
        </div>
      </header>
      <main id="main" className={styles.main}>
        <Outlet />
      </main>
    </div>
  );
}
