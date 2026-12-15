import { useEffect, useId, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { Logo } from './Logo';
import { DOWNLOAD_PATH, NAV_ITEMS } from './navItems';
import styles from './Header.module.css';

export function Header() {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const location = useLocation();

  // ページを移ったらメニューを閉じる
  const [lastPath, setLastPath] = useState(location.pathname);
  if (lastPath !== location.pathname) {
    setLastPath(location.pathname);
    setOpen(false);
  }

  // Esc キーで閉じる
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <header className={styles.header}>
      <div className={`container ${styles.inner}`}>
        <Link to="/" className={styles.logoLink}>
          <Logo />
          <span className="visually-hidden">（ホームへ）</span>
        </Link>

        <nav aria-label="メインメニュー" className={styles.nav}>
          <button
            ref={buttonRef}
            type="button"
            className={styles.menuButton}
            aria-expanded={open}
            aria-controls={menuId}
            onClick={() => setOpen((value) => !value)}
          >
            <span className={styles.menuIcon} data-open={open} aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            <span className="visually-hidden">{open ? 'メニューを閉じる' : 'メニューを開く'}</span>
          </button>

          <ul id={menuId} className={styles.menu} data-open={open}>
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ''}`}
                >
                  <span className={styles.en}>{item.en}</span>
                  <span className={styles.ja}>{item.ja}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <Link to={DOWNLOAD_PATH} className={`button button--primary ${styles.download}`}>
          <DownloadIcon />
          <span>ダウンロード</span>
        </Link>
      </div>
    </header>
  );
}

function DownloadIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path d="M7 1h2v7h3l-4 4-4-4h3z M2 13h12v2H2z" fill="currentColor" shapeRendering="crispEdges" />
    </svg>
  );
}
