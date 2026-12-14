import { useState } from 'react';
import { Navigate } from 'react-router';
import { CopyButton } from '../components/ui/CopyButton';
import { usePageMeta } from '../lib/usePageMeta';
import { signInWithGoogle, signOutAdmin } from './adminFirebase';
import { useAdmin } from './AdminAuth';
import styles from './admin.module.css';

/** 管理者ログイン（Google アカウント） */
export default function AdminLoginPage() {
  usePageMeta('管理者ログイン');
  const state = useAdmin();
  const [error, setError] = useState('');

  if (state.status === 'admin') return <Navigate to="/admin" replace />;

  const login = async () => {
    setError('');
    try {
      await signInWithGoogle();
    } catch (e) {
      const code = (e as { code?: string }).code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return;
      setError(
        code === 'auth/unauthorized-domain'
          ? 'このURLではログインできません。本番のURL（https://amemaru-lost-connection.web.app）から開いてください。'
          : `ログインできませんでした（${code || String(e)}）`,
      );
    }
  };

  return (
    <div className={styles.page} style={{ maxWidth: '40rem' }}>
      <h1 className={styles.title}>管理者ログイン</h1>

      {state.status === 'error' && <p className={styles.errorBox}>{state.message}</p>}

      {state.status === 'notAdmin' ? (
        <div className={styles.page}>
          <p className={styles.errorBox}>このアカウント（{state.user.email}）は、管理者として登録されていません。</p>
          <div className={styles.field}>
            <p className={styles.label}>このアカウントのUID</p>
            <div className={styles.row}>
              <code className={styles.input}>{state.user.uid}</code>
              <CopyButton text={state.user.uid} label="UIDをコピー" />
            </div>
          </div>
          <p className={styles.help}>
            Firebase コンソールの Firestore で、コレクション <code>admins</code> に、ドキュメントIDを上のUIDにしたドキュメント（フィールド
            <code>role</code> ＝ <code>admin</code>）を作ってから、このページを再読み込みしてください。
          </p>
          <div className={styles.row}>
            <button type="button" className="button" onClick={() => window.location.reload()}>
              再読み込み
            </button>
            <button type="button" className="button" onClick={() => signOutAdmin()}>
              別のアカウントでログイン
            </button>
          </div>
        </div>
      ) : (
        <div className={styles.page}>
          <p className={styles.help}>管理者として登録した Google アカウントでログインしてください。</p>
          <button type="button" className="button button--primary" onClick={login} style={{ justifySelf: 'start' }}>
            Google でログイン
          </button>
          {error && <p className={styles.errorBox}>{error}</p>}
        </div>
      )}
    </div>
  );
}
