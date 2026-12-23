import { Link } from 'react-router';
import { Logo } from '../components/layout/Logo';
import { NewsList } from '../components/news/NewsList';
import common from '../components/ui/common.module.css';
import { DataView } from '../components/ui/DataView';
import { Empty } from '../components/ui/Empty';
import { Markdown } from '../components/ui/Markdown';
import { ImageOrPlaceholder } from '../components/ui/Placeholder';
import { Section } from '../components/ui/Section';
import { Skeleton } from '../components/ui/Skeleton';
import {
  getAnnouncedFloors,
  getModVersions,
  getModpackVersions,
  getPublishedNews,
  getSiteContent,
  isFloorReleased,
  pickLatest,
} from '../data/api';
import { displayNameOf, plannedDateOf, plannedLabel } from '../data/floors';
import { useData } from '../data/useData';
import { formatDate } from '../lib/date';
import { usePageMeta } from '../lib/usePageMeta';
import { youTubeIdFrom } from '../lib/youtube';
import { HeroBackdrop } from './home/HeroBackdrop';
import { TrailerVideo } from './home/TrailerVideo';
import pageStyles from './page.module.css';
import styles from './HomePage.module.css';

const SUB_LINKS = [
  { to: '/system', en: 'SYSTEM', ja: 'システム' },
  { to: '/jobs', en: 'JOB', ja: '職業' },
  { to: '/guide', en: 'GUIDE', ja: '攻略情報' },
];

export default function HomePage() {
  usePageMeta();
  const home = useData('siteContent/home', () => getSiteContent('home'));
  const news = useData('news', getPublishedNews);
  const modpacks = useData('modpackVersions', getModpackVersions);
  const mods = useData('modVersions', getModVersions);

  const content = home.status === 'success' ? home.data : null;
  // アップデートは amemaru（MOD本体）だけを入れ替えるので、登録されていればそちらの版を出す（両方の読み込みを待ってから出す）
  const versionsReady = modpacks.status !== 'loading' && mods.status !== 'loading';
  const latestMod = versionsReady && mods.status === 'success' ? pickLatest(mods.data) : null;
  const latestModpack = versionsReady && modpacks.status === 'success' ? pickLatest(modpacks.data) : null;
  const urgent = news.status === 'success' ? news.data.filter((n) => n.priority === 'urgent') : [];
  const trailerId = content?.trailerUrl ? youTubeIdFrom(content.trailerUrl) : null;

  return (
    <>
      <section className={styles.hero} aria-labelledby="hero-title">
        <HeroBackdrop />
        <div className={`container ${styles.heroInner}`}>
          <Logo size="hero" as="h1" id="hero-title" />
          {content?.catchCopy && <p className={styles.catchCopy}>{content.catchCopy}</p>}
          <div className={styles.actions}>
            <Link to="/start" className={`button button--primary ${styles.mainAction}`}>
              はじめかた・ダウンロード
            </Link>
            <p className={styles.version} aria-live="polite">
              {latestMod ? (
                <>
                  最新の amemaru：<strong>ver. {latestMod.version}</strong>（{formatDate(latestMod.releasedAt)}）
                </>
              ) : latestModpack ? (
                <>
                  最新のMODパック：<strong>ver. {latestModpack.version}</strong>（{formatDate(latestModpack.releasedAt)}）
                </>
              ) : (
                <>&nbsp;</>
              )}
            </p>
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

      {urgent.length > 0 && (
        <div className="container">
          <aside className={styles.urgent} aria-label="重要なお知らせ">
            <span className={`${common.badge} ${common.badgeDanger}`}>緊急</span>
            <ul className={styles.urgentList}>
              {urgent.map((n) => (
                <li key={n.id}>
                  <Link to={`/news/${n.id}`}>{n.title}</Link>
                </li>
              ))}
            </ul>
          </aside>
        </div>
      )}

      <div className={`container ${pageStyles.body}`}>
        {trailerId && (
          <Section id="trailer" title="トレーラー" en="TRAILER">
            <TrailerVideo videoId={trailerId} />
          </Section>
        )}

        <Section id="news" title="最新のお知らせ" en="NEWS">
          <DataView
            state={news}
            isEmpty={(items) => items.length === 0}
            empty={<Empty message="お知らせはまだありません。" />}
            skeleton={<Skeleton lines={5} />}
          >
            {(items) => <NewsList items={items.slice(0, 5)} />}
          </DataView>
          <Link to="/news" className={`${styles.more} ${common.moreLink}`}>
            お知らせの一覧へ
          </Link>
        </Section>

        <Section id="features" title="AMEMARUの特徴" en="FEATURES">
          <DataView
            state={home}
            isEmpty={(h) => !h.features || h.features.length === 0}
            skeleton={<Skeleton variant="card" count={3} />}
          >
            {(h) => (
              <ul className={`${common.grid} ${styles.plainList}`}>
                {[...(h.features ?? [])]
                  .sort((a, b) => a.order - b.order)
                  .map((feature) => (
                    <li key={feature.title} className={common.card}>
                      {feature.iconUrl ? (
                        <img src={feature.iconUrl} alt="" className={styles.featureIcon} loading="lazy" />
                      ) : (
                        <span className={styles.featureMark} aria-hidden="true" />
                      )}
                      <h3 className={common.cardTitle}>{feature.title}</h3>
                      <Markdown source={feature.body} />
                    </li>
                  ))}
              </ul>
            )}
          </DataView>
          <DataView state={home} empty={null} skeleton={null} isEmpty={(h) => !h.introText}>
            {(h) => <Markdown source={h.introText} className={styles.intro} />}
          </DataView>
        </Section>

        <Section id="story" title="世界観・ストーリー" en="STORY">
          <DataView
            state={home}
            isEmpty={(h) => !h.worldStory && !h.glossary?.length && !h.characters?.length}
            skeleton={<Skeleton lines={4} />}
          >
            {(h) => (
              <div className={styles.story}>
                {h.worldStory && <Markdown source={h.worldStory} className={styles.storyText} />}
                {h.worldImages && h.worldImages.length > 0 && (
                  <div className={common.grid}>
                    {h.worldImages.map((image) => (
                      <ImageOrPlaceholder key={image.url} src={image.url} alt={image.alt ?? ''} />
                    ))}
                  </div>
                )}
                {h.characters && h.characters.length > 0 && (
                  <div className={styles.subBlock}>
                    <h3 className={styles.subTitle}>主な登場人物</h3>
                    <ul className={`${common.grid} ${styles.plainList}`}>
                      {h.characters.map((c) => (
                        <li key={c.name} className={common.card}>
                          <p className={common.cardTitle}>{c.name}</p>
                          <p className={common.muted}>{c.description}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {h.glossary && h.glossary.length > 0 && (
                  <div className={styles.subBlock}>
                    <h3 className={styles.subTitle}>世界のことば</h3>
                    <dl className={styles.glossary}>
                      {h.glossary.map((g) => (
                        <div key={g.term}>
                          <dt>{g.term}</dt>
                          <dd>{g.description}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                )}
              </div>
            )}
          </DataView>
        </Section>

        <Section id="tower" title="塔の解放状況" en="TOWER">
          <TowerStatus />
        </Section>
      </div>
    </>
  );
}

/** 最新の解放済みの階と、次の解放予定 */
function TowerStatus() {
  const floors = useData('floors', getAnnouncedFloors);
  const schedule = useData('siteContent/schedule', () => getSiteContent('schedule'));
  const scheduleData = schedule.status === 'success' ? schedule.data : null;

  return (
    <DataView state={floors} isEmpty={(list) => list.length === 0} skeleton={<Skeleton lines={2} />}>
      {(list) => {
        const released = list.filter((f) => isFloorReleased(f));
        const latest = released.at(-1);
        const next = list.find((f) => !isFloorReleased(f));
        return (
          <div className={styles.tower}>
            <div className={common.card}>
              <p className={common.muted}>解放済み</p>
              <p className={styles.towerValue}>{latest ? `${latest.number}階まで` : 'まだありません'}</p>
              {latest && (
                <Link to={`/guide/floors/${latest.number}`} className={styles.more}>
                  {latest.number}階の攻略情報へ
                </Link>
              )}
            </div>
            <div className={common.card}>
              <p className={common.muted}>次の解放</p>
              {next ? (
                <>
                  <p className={styles.towerValue}>
                    {next.number}階「{displayNameOf(next)}」
                  </p>
                  <p>{plannedLabel(plannedDateOf(next, scheduleData))}</p>
                </>
              ) : (
                <p className={styles.towerValue}>近日発表</p>
              )}
            </div>
          </div>
        );
      }}
    </DataView>
  );
}
