import { Link, useParams } from 'react-router';
import common from '../components/ui/common.module.css';
import { DataView } from '../components/ui/DataView';
import { Empty } from '../components/ui/Empty';
import { Markdown } from '../components/ui/Markdown';
import { PageHeader } from '../components/ui/PageHeader';
import { ImageOrPlaceholder } from '../components/ui/Placeholder';
import { Section } from '../components/ui/Section';
import { Skeleton } from '../components/ui/Skeleton';
import { Toc } from '../components/ui/Toc';
import { getBoss, getGimmick } from '../data/api';
import type { Boss, Gimmick, NamedText } from '../data/types';
import { useData } from '../data/useData';
import { usePageMeta } from '../lib/usePageMeta';
import pageStyles from './page.module.css';
import styles from './FloorPage.module.css';

async function loadBoss(id: string): Promise<{ boss: Boss; gimmicks: Gimmick[] } | null> {
  const boss = await getBoss(id);
  if (!boss) return null;
  const gimmicks = await Promise.all((boss.gimmickIds ?? []).map(getGimmick));
  return { boss, gimmicks: gimmicks.filter((g): g is Gimmick => g !== null) };
}

const NOT_READY = <Empty compact />;

function NamedList({ items }: { items?: NamedText[] }) {
  if (!items?.length) return NOT_READY;
  return (
    <dl className={common.facts}>
      {items.map((item) => (
        <div key={item.name} style={{ display: 'contents' }}>
          <dt>{item.name}</dt>
          <dd>{item.description}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function BossPage() {
  const { id = '' } = useParams();
  const state = useData(`boss/${id}`, () => loadBoss(id));
  const boss = state.status === 'success' ? state.data?.boss : undefined;
  usePageMeta(boss?.name ?? 'ボス', boss ? `${boss.floorNumber}階のボス「${boss.name}」の攻略情報。` : undefined);

  return (
    <>
      <PageHeader en="BOSS" title={boss?.name ?? 'ボス'} lead={boss ? `${boss.floorNumber}階のボス` : undefined} />
      <div className={`container ${pageStyles.body}`}>
        <DataView
          state={state}
          skeleton={<Skeleton lines={8} />}
          empty={<Empty title="まだ公開されていません" message="このボスの情報は、階が解放されると公開されます。" />}
        >
          {({ boss: b, gimmicks }) => (
            <>
              <Toc
                items={[
                  { id: 'info', label: 'HP・基本情報' },
                  { id: 'attacks', label: '攻撃パターン' },
                  { id: 'skills', label: '特殊スキル' },
                  { id: 'gimmicks', label: '関連ギミック' },
                  { id: 'tips', label: '攻略のヒント' },
                  { id: 'party', label: '推奨パーティー構成' },
                ]}
              />
              <div className={styles.top}>
                <ImageOrPlaceholder src={b.imageUrl} alt={b.name} label="BOSS" />
                <dl className={common.facts}>
                  <dt>出現する階</dt>
                  <dd>
                    <Link to={`/guide/floors/${b.floorNumber}`}>{b.floorNumber}階</Link>
                  </dd>
                  <dt>HP</dt>
                  <dd>
                    {typeof b.hp === 'number' ? b.hp.toLocaleString('ja-JP') : NOT_READY}
                    {b.hpNote && <span className={common.muted}>（{b.hpNote}）</span>}
                  </dd>
                </dl>
              </div>
              <Section id="info" title="HP・基本情報" en="INFO">
                {b.basicInfo ? <Markdown source={b.basicInfo} /> : NOT_READY}
              </Section>
              <Section id="attacks" title="攻撃パターン" en="ATTACKS">
                <NamedList items={b.attackPatterns} />
              </Section>
              <Section id="skills" title="特殊スキル" en="SKILLS">
                <NamedList items={b.specialSkills} />
              </Section>
              <Section id="gimmicks" title="関連ギミック" en="GIMMICK">
                {gimmicks.length === 0 ? (
                  NOT_READY
                ) : (
                  <ul>
                    {gimmicks.map((g) => (
                      <li key={g.id}>
                        <Link to={`/guide/floors/${g.floorNumber}#gimmick-${g.id}`}>{g.name}</Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Section>
              <Section id="tips" title="攻略のヒント" en="TIPS">
                {b.tips ? <Markdown source={b.tips} /> : NOT_READY}
              </Section>
              <Section id="party" title="推奨パーティー構成" en="PARTY">
                {b.recommendedParty ? <Markdown source={b.recommendedParty} /> : NOT_READY}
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
