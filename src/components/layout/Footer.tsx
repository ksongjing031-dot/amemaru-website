import { Link } from 'react-router';
import { Logo } from './Logo';
import { NAV_ITEMS } from './navItems';
import styles from './Footer.module.css';

export interface ExternalLink {
  label: string;
  url: string;
}

interface FooterProps {
  /** 外部リンク（Discord など）。管理画面で登録したものを渡す */
  externalLinks?: ExternalLink[];
  /** コピーライト表記。管理画面で登録したものを渡す */
  copyright?: string;
}

const DEFAULT_COPYRIGHT = '© 2026 AMEMARU: LOST CONNECTION';

export function Footer({ externalLinks = [], copyright }: FooterProps) {
  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.inner}`}>
        <div className={styles.brand}>
          <Logo />
        </div>

        <nav aria-label="フッターメニュー" className={styles.columns}>
          <ul className={styles.list}>
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <Link to={item.to}>
                  {item.en}
                  <span className={styles.ja}>{item.ja}</span>
                </Link>
              </li>
            ))}
            <li>
              <Link to="/privacy">
                PRIVACY
                <span className={styles.ja}>プライバシーポリシー</span>
              </Link>
            </li>
          </ul>

          {externalLinks.length > 0 && (
            <ul className={styles.list} aria-label="外部リンク">
              {externalLinks.map((link) => (
                <li key={link.url}>
                  <a href={link.url} target="_blank" rel="noopener noreferrer">
                    {link.label}
                    <span className="visually-hidden">（新しいタブで開きます）</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </nav>

        <div className={styles.bottom}>
          <p className={styles.copyright}>{copyright || DEFAULT_COPYRIGHT}</p>
          <p className={styles.notice} lang="en">
            NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT.
          </p>
        </div>
      </div>
    </footer>
  );
}
