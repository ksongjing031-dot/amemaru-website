import { useState } from 'react';
import { Link } from 'react-router';
import common from '../components/ui/common.module.css';
import { DataView } from '../components/ui/DataView';
import { Empty } from '../components/ui/Empty';
import { PageHeader } from '../components/ui/PageHeader';
import { ImageOrPlaceholder } from '../components/ui/Placeholder';
import { Section } from '../components/ui/Section';
import { Skeleton } from '../components/ui/Skeleton';
import { getAnnouncedFloors, getReleasedFloorDetails, getSiteContent, isFloorReleased } from '../data/api';
import { displayNameOf, plannedDateOf, plannedLabel } from '../data/floors';
import type { Floor, FloorDetail } from '../data/types';
import { useData } from '../data/useData';
import { usePageMeta } from '../lib/usePageMeta';
import pageStyles from './page.module.css';
import styles from './GuidePage.module.css';

interface GuideData {
  floors: Floor[];
  details: Map<number, FloorDetail>;
}

async function loadGuide(): Promise<GuideData> {
  const floors = await getAnnouncedFloors();
  const details = await getReleasedFloorDetails(floors);
  return { floors, details };
}

/** 推奨レベル帯の絞り込み（10ずつ） */
function levelBand(detail?: FloorDetail): number | null {
  const level = detail?.recommendedLevel?.min;
  return typeof level === 'number' ? Math.floor(level / 10) * 10 : null;
}

export default function GuidePage() {
  usePageMeta('攻略情報', 'AMEMARU: LOST CONNECTION の塔の階層・ボス・ギミックの攻略情報。');
  const guide = useData('guide', loadGuide);
  const schedule = useData('siteContent/schedule', () => getSiteContent('schedule'));
  const scheduleData = schedule.status === 'success' ? schedule.data : null;
  const [keyword, setKeyword] = useState('');
  const [band, setBand] = useState('');

  return (
    <>
      <PageHeader en="GUIDE" title="攻略情報" lead="解放された階の情報を順に公開します。" />
      <div className={`container ${pageStyles.body}`}>
        <DataView state={guide} isEmpty={(g) => g.floors.length === 0} skeleton={<Skeleton variant="card" count={4} />}>
          {({ floors, details }) => {
            const released = floors.filter((f) => isFloorReleased(f) && details.has(f.number));
            const upcoming = floors.filter((f) => !isFloorReleased(f));
            const bands = [...new Set(released.map((f) => levelBand(details.get(f.number))).filter((b) => b !== null))].sort(
              (a, b) => a - b,
            );
            const words = keyword.trim().toLowerCase();
            const shown = released.filter((floor) => {
              const detail = details.get(floor.number);
              if (band !== '' && String(levelBand(detail)) !== band) return false;
              if (!words) return true;
              return `${floor.number}階 ${detail?.name ?? ''} ${(detail?.monsters ?? []).join(' ')}`.toLowerCase().includes(words);
            });

            return (
              <>
                <Section id="released" title="解放済みの階" en="FLOORS">
                  {released.length === 0 ? (
                    <Empty title="まだ解放された階はありません" />
                  ) : (
                    <>
                      <div className={styles.filters}>
                        <div className={styles.field}>
                          <label htmlFor="guide-search" className={common.muted}>
                            キーワード
                          </label>
                          <input
                            id="guide-search"
                            type="search"
                            className={common.input}
                            placeholder="階の名前・モンスター"
                            value={keyword}
                            onChange={(event) => setKeyword(event.target.value)}
                          />
                        </div>
                        <div className={styles.field}>
                          <label htmlFor="guide-band" className={common.muted}>
                            推奨レベル
                          </label>
                          <select id="guide-band" className={common.input} value={band} onChange={(event) => setBand(event.target.value)}>
                            <option value="">すべて</option>
                            {bands.map((b) => (
                              <option key={b} value={String(b)}>
                                Lv {b}〜{b + 9}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      {shown.length === 0 ? (
                        <Empty title="見つかりませんでした" message="条件を変えてみてください。" />
                      ) : (
                        <ul className={`${common.grid} ${styles.list}`}>
                          {shown.map((floor) => {
                            const detail = details.get(floor.number);
                            return (
                              <li key={floor.id}>
                                <Link to={`/guide/floors/${floor.number}`} className={`${common.card} ${styles.card}`}>
                                  <ImageOrPlaceholder src={detail?.imageUrl} alt={detail?.name ?? ''} label={`${floor.number}F`} />
                                  <p className={styles.floorNumber}>{floor.number}階</p>
                                  <h3 className={common.cardTitle}>{detail?.name ?? displayNameOf(floor)}</h3>
                                  <p className={common.muted}>
                                    推奨レベル：
                                    {detail?.recommendedLevel
                                      ? `${detail.recommendedLevel.min}〜${detail.recommendedLevel.max}`
                                      : '準備中'}
                                  </p>
                                </Link>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </>
                  )}
                </Section>

                {upcoming.length > 0 && (
                  <Section id="upcoming" title="解放予定の階" en="COMING SOON">
                    <ul className={`${common.grid} ${styles.list}`}>
                      {upcoming.map((floor) => (
                        <li key={floor.id} className={`${common.card} ${styles.upcoming}`}>
                          <p className={styles.floorNumber}>{floor.number}階</p>
                          <p className={common.cardTitle}>{displayNameOf(floor)}</p>
                          <p className={common.muted}>{plannedLabel(plannedDateOf(floor, scheduleData))}</p>
                        </li>
                      ))}
                    </ul>
                  </Section>
                )}
              </>
            );
          }}
        </DataView>
      </div>
    </>
  );
}
