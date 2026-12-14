import { Link, useParams } from 'react-router';
import { GimmickCard } from '../components/guide/GimmickCard';
import common from '../components/ui/common.module.css';
import { DataView } from '../components/ui/DataView';
import { Empty } from '../components/ui/Empty';
import { Markdown } from '../components/ui/Markdown';
import { PageHeader } from '../components/ui/PageHeader';
import { ImageOrPlaceholder } from '../components/ui/Placeholder';
import { Section } from '../components/ui/Section';
import { Skeleton } from '../components/ui/Skeleton';
import { Toc } from '../components/ui/Toc';
import { getBoss, getFloorDetail, getGimmick } from '../data/api';
import type { Boss, FloorDetail, Gimmick } from '../data/types';
import { useData } from '../data/useData';
import { usePageMeta } from '../lib/usePageMeta';
import pageStyles from './page.module.css';
import styles from './FloorPage.module.css';

interface FloorData {
  detail: FloorDetail;
  bosses: Boss[];
  gimmicks: Gimmick[];
}

async function loadFloor(floorNumber: string): Promise<FloorData | null> {
  const detail = await getFloorDetail(floorNumber);
  if (!detail) return null;
  const [bosses, gimmicks] = await Promise.all([
    Promise.all((detail.bossIds ?? []).map(getBoss)),
    Promise.all((detail.gimmickIds ?? []).map(getGimmick)),
  ]);
  return {
    detail,
    bosses: bosses.filter((b): b is Boss => b !== null),
    gimmicks: gimmicks.filter((g): g is Gimmick => g !== null).sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
  };
}

const NOT_READY = <Empty compact />;

export default function FloorPage() {
  const { number = '' } = useParams();
  const floor = useData(`floor/${number}`, () => loadFloor(number));
  const detail = floor.status === 'success' ? floor.data?.detail : undefined;
  usePageMeta(detail ? `${number}階 ${detail.name}` : `${number}階`, detail ? `${number}階「${detail.name}」の攻略情報。` : undefined);

  return (
    <>
      <PageHeader en={`FLOOR ${number}`} title={detail ? `${number}階 ${detail.name}` : `${number}階`} lead={detail?.chapterTitle} />
      <div className={`container ${pageStyles.body}`}>
        <DataView
          state={floor}
          skeleton={<Skeleton lines={8} />}
          empty={<Empty title="まだ公開されていません" message="この階の情報は、解放されると公開されます。" />}
        >
          {({ detail: d, bosses, gimmicks }) => (
            <>
              <Toc
                items={[
                  { id: 'area', label: 'エリアの特徴' },
                  { id: 'monsters', label: '出現モンスター' },
                  { id: 'items', label: '入手可能なアイテム' },
                  { id: 'bosses', label: 'ボス' },
                  { id: 'gimmicks', label: 'ギミック' },
                ]}
              />
              <div className={styles.top}>
                <ImageOrPlaceholder src={d.imageUrl} alt={d.name} label={`${number}F`} />
                <dl className={common.facts}>
                  <dt>階層</dt>
                  <dd>{number}階</dd>
                  <dt>推奨レベル</dt>
                  <dd>{d.recommendedLevel ? `${d.recommendedLevel.min}〜${d.recommendedLevel.max}` : NOT_READY}</dd>
                </dl>
              </div>

              <Section id="area" title="エリアの特徴" en="AREA">
                {d.features ? <Markdown source={d.features} /> : NOT_READY}
              </Section>

              <Section id="monsters" title="出現モンスター" en="MONSTERS">
                {d.monsters?.length ? <Tags items={d.monsters} /> : NOT_READY}
              </Section>

              <Section id="items" title="入手可能なアイテム" en="ITEMS">
                {d.items?.length ? <Tags items={d.items} /> : NOT_READY}
              </Section>

              <Section id="bosses" title="ボス" en="BOSS">
                {bosses.length === 0 ? (
                  NOT_READY
                ) : (
                  <ul className={`${common.grid} ${styles.plain}`}>
                    {bosses.map((boss) => (
                      <li key={boss.id}>
                        <Link to={`/guide/bosses/${boss.id}`} className={common.card}>
                          <ImageOrPlaceholder src={boss.imageUrl} alt={boss.name} label="BOSS" />
                          <p className={common.cardTitle}>{boss.name}</p>
                          <p className={common.muted}>攻撃パターン・攻略のヒントを見る</p>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Section>

              <Section id="gimmicks" title="ギミック" en="GIMMICK">
                {gimmicks.length === 0 ? (
                  NOT_READY
                ) : (
                  <div className={styles.gimmicks}>
                    {gimmicks.map((gimmick) => (
                      <GimmickCard key={gimmick.id} gimmick={gimmick} />
                    ))}
                  </div>
                )}
              </Section>
            </>
          )}
        </DataView>
        <Link to="/guide" className={common.backLink}>
          ← 階層の一覧へ戻る
        </Link>
      </div>
    </>
  );
}

function Tags({ items }: { items: string[] }) {
  return (
    <ul className={styles.tags}>
      {items.map((item) => (
        <li key={item} className={common.badge}>
          {item}
        </li>
      ))}
    </ul>
  );
}
