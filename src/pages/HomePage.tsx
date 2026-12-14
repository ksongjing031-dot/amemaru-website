import { Link } from 'react-router';
import { Logo } from '../components/layout/Logo';
import { Empty } from '../components/ui/Empty';
import { Section } from '../components/ui/Section';
import { usePageMeta } from '../lib/usePageMeta';
import { HeroBackdrop } from './home/HeroBackdrop';
import pageStyles from './page.module.css';
import styles from './HomePage.module.css';

const SUB_LINKS = [
  { to: '/system', en: 'SYSTEM', ja: 'システム' },
  { to: '/jobs', en: 'JOB', ja: '職業' },
  { to: '/guide', en: 'GUIDE', ja: '攻略情報' },
];

export default function HomePage() {
  usePageMeta();

  return (
    <>
      <section className={styles.hero} aria-labelledby="hero-title">
        <HeroBackdrop />
        <div className={`container ${styles.heroInner}`}>
          <Logo size="hero" as="h1" id="hero-title" />
          {/* キャッチコピーは管理画面で登録した内容を、フェーズ2から表示する */}
          <div className={styles.actions}>
            <Link to="/start" className={`button button--primary ${styles.mainAction}`}>
              はじめかた・ダウンロード
            </Link>
            <ul className={styles.subActions}>
              {SUB_LINKS.map((link) => (
                <li key={link.to}>
                  <Link to={link.to} className={`button ${styles.subAction}`}>
                    <span className={styles.subEn}>{link.en}</span>
                    <span className={styles.subJa}>{link.ja}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <div className={`container ${pageStyles.body}`}>
        <Section id="news" title="最新のお知らせ" en="NEWS">
          <Empty message="お知らせは準備中です。" />
        </Section>
        <Section id="features" title="AMEMARUの特徴" en="FEATURES">
          <Empty />
        </Section>
        <Section id="story" title="世界観・ストーリー" en="STORY">
          <Empty />
        </Section>
        <Section id="tower" title="塔の解放状況" en="TOWER">
          <Empty />
        </Section>
      </div>
    </>
  );
}
