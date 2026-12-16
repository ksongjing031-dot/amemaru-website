import { TableScroll } from '../components/ui/TableScroll';
import { Link, useParams } from 'react-router';
import { JobIcon, RoleBadges } from '../components/jobs/JobParts';
import common from '../components/ui/common.module.css';
import { DataView } from '../components/ui/DataView';
import { Empty } from '../components/ui/Empty';
import { PageHeader } from '../components/ui/PageHeader';
import { Section } from '../components/ui/Section';
import { Skeleton } from '../components/ui/Skeleton';
import { Toc } from '../components/ui/Toc';
import { getCraftables, getJob, getJobs, getSkills } from '../data/api';
import type { Craftable, Job, Skill } from '../data/types';
import { useData } from '../data/useData';
import { usePageMeta } from '../lib/usePageMeta';
import pageStyles from './page.module.css';
import styles from './JobDetailPage.module.css';

const NOT_READY = <span className={common.muted}>準備中</span>;

function Text({ value }: { value?: string | null }) {
  return value ? <p>{value}</p> : NOT_READY;
}

export default function JobDetailPage() {
  const { slug = '' } = useParams();
  const job = useData(`jobs/${slug}`, () => getJob(slug));
  const data = job.status === 'success' ? job.data : null;
  usePageMeta(data?.nameJa ?? '職業', data?.summary);

  return (
    <>
      <PageHeader en="JOB" title={data?.nameJa ?? '職業'} />
      <div className={`container ${pageStyles.body}`}>
        <DataView
          state={job}
          skeleton={<Skeleton lines={6} />}
          empty={<Empty title="職業が見つかりません" message="まだ公開されていない可能性があります。" />}
        >
          {(j) => (j.type === 'craft' ? <CraftJob job={j} /> : <CombatJob job={j} />)}
        </DataView>
        <Link to="/jobs" className={common.backLink}>
          職業の一覧へ戻る
        </Link>
      </div>
    </>
  );
}

function JobHeader({ job }: { job: Job }) {
  return (
    <div className={`${common.card} ${styles.header}`}>
      <JobIcon job={job} size={72} />
      <div className={styles.headerText}>
        <p className={styles.names}>
          <span className={styles.nameJa}>{job.nameJa}</span>
          {job.nameEn && <span className={styles.nameEn}>{job.nameEn}</span>}
        </p>
        <RoleBadges job={job} />
        {job.weapon && <p className={common.muted}>武器：{job.weapon}</p>}
      </div>
    </div>
  );
}

function CombatJob({ job }: { job: Job }) {
  const skills = useData(`jobs/${job.id}/skills`, () => getSkills(job.id));
  const jobs = useData('jobs', getJobs);
  const uppers = jobs.status === 'success' ? jobs.data.filter((j) => j.baseJob === job.id) : [];

  return (
    <div className={styles.stack}>
      <JobHeader job={job} />
      <Toc
        items={[
          { id: 'overview', label: '概要' },
          { id: 'style', label: '戦い方' },
          { id: 'skills', label: '固有スキル' },
          ...(uppers.length > 0 ? [{ id: 'upper', label: '上位職' }] : []),
        ]}
      />
      <Section id="overview" title="概要" en="OVERVIEW">
        <Text value={job.summary} />
        {job.gauge && (
          <div className={common.card}>
            <p className={common.cardTitle}>ゲージ「{job.gauge.name}」</p>
            <p className={common.muted}>{job.gauge.description}</p>
          </div>
        )}
        {job.schools && job.schools.length > 0 && (
          <div className={common.grid}>
            {job.schools.map((school) => (
              <div key={school.id} className={common.card}>
                <p className={common.cardTitle}>流派「{school.name}」</p>
                <p className={common.muted}>{school.description}</p>
              </div>
            ))}
          </div>
        )}
      </Section>

      <Section id="style" title="戦い方" en="STYLE">
        <dl className={styles.styleList}>
          <div>
            <dt>戦闘スタイル</dt>
            <dd>
              <Text value={job.combatStyle} />
            </dd>
          </div>
          <div>
            <dt>得意分野</dt>
            <dd>{job.strengths?.length ? <TextList items={job.strengths} /> : NOT_READY}</dd>
          </div>
          <div>
            <dt>苦手分野</dt>
            <dd>{job.weaknesses?.length ? <TextList items={job.weaknesses} /> : NOT_READY}</dd>
          </div>
          <div>
            <dt>おすすめのプレイスタイル</dt>
            <dd>
              <Text value={job.recommendedPlaystyle} />
            </dd>
          </div>
        </dl>
      </Section>

      <Section id="skills" title="固有スキル" en="SKILLS">
        <DataView state={skills} isEmpty={(list) => list.length === 0} skeleton={<Skeleton lines={6} />}>
          {(list) => <SkillTables skills={list} job={job} />}
        </DataView>
      </Section>

      {uppers.length > 0 && (
        <Section id="upper" title="上位職" en="ADVANCED">
          <ul className={`${common.grid} ${styles.plainList}`}>
            {uppers.map((upper) => (
              <li key={upper.id}>
                <Link to={`/jobs/${upper.id}`} className={common.card}>
                  <p className={common.cardTitle}>{upper.nameJa}</p>
                  {upper.summary && <p className={common.muted}>{upper.summary}</p>}
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}

function TextList({ items }: { items: string[] }) {
  return (
    <ul className={styles.textList}>
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

const TYPE_LABEL: Record<string, string> = { active: 'アクティブ', passive: 'パッシブ', awakening: '覚醒' };

/** スキル名の下に出す種類（例：奥義・アクティブ） */
function skillLabel(skill: Skill) {
  return [skill.ultimate ? '奥義' : '', skill.type ? (TYPE_LABEL[skill.type] ?? '') : ''].filter(Boolean).join('・');
}

function cooldownText(skill: Skill) {
  if (skill.type === 'passive' || skill.type === 'awakening') return '—';
  if (skill.cooldownSec === null || skill.cooldownSec === undefined) return '準備中';
  const perRank = skill.cooldownPerRank ? `（段ごとに${skill.cooldownPerRank > 0 ? '+' : ''}${skill.cooldownPerRank}秒）` : '';
  return `${skill.cooldownSec}秒${perRank}`;
}

function conditionText(skill: Skill) {
  const parts = [];
  if (skill.minLevel) parts.push(`Lv${skill.minLevel}から`);
  if (skill.mpCost) parts.push(`MP ${skill.mpCost}`);
  if (skill.conditions) parts.push(skill.conditions);
  return parts.length > 0 ? parts.join('・') : '—';
}

/** スキルを流派ごとの表にする */
function SkillTables({ skills, job }: { skills: Skill[]; job: Job }) {
  const schools = job.schools ?? [];
  const groups = [
    ...schools.map((school) => ({ key: school.id, title: `流派「${school.name}」`, items: skills.filter((s) => s.school === school.id) })),
    { key: 'other', title: schools.length > 0 ? 'そのほか' : 'スキル', items: skills.filter((s) => !schools.some((sc) => sc.id === s.school)) },
  ].filter((group) => group.items.length > 0);

  return (
    <div className={styles.stack}>
      {groups.map((group) => (
        <TableScroll key={group.key} label={`${group.title}の表`}>
          <table className={`${common.table} ${common.tableWide}`}>
            <caption>{group.title}</caption>
            <thead>
              <tr>
                <th scope="col">スキル名</th>
                <th scope="col">効果</th>
                <th scope="col">クールタイム</th>
                <th scope="col">使用条件</th>
              </tr>
            </thead>
            <tbody>
              {group.items.map((skill) => (
                <tr key={skill.id}>
                  <th scope="row">
                    {skill.name}
                    {skillLabel(skill) && <span className={styles.skillType}>{skillLabel(skill)}</span>}
                  </th>
                  <td>{skill.effect || '準備中'}</td>
                  <td className={styles.nowrap}>{cooldownText(skill)}</td>
                  <td>{conditionText(skill)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
      ))}
    </div>
  );
}

function CraftJob({ job }: { job: Job }) {
  const items = useData(`jobs/${job.id}/craftables`, () => getCraftables(job.id));
  return (
    <div className={styles.stack}>
      <JobHeader job={job} />
      <Section id="overview" title="概要" en="OVERVIEW">
        <Text value={job.summary} />
        <dl className={common.facts}>
          <dt>専門分野</dt>
          <dd>{job.specialty || NOT_READY}</dd>
          <dt>対応する工房</dt>
          <dd>{job.workshop || NOT_READY}</dd>
        </dl>
      </Section>
      <Section id="craftables" title="生産できるアイテム" en="CRAFTING">
        <DataView state={items} isEmpty={(list) => list.length === 0} skeleton={<Skeleton lines={6} />}>
          {(list) => <CraftTable items={list} />}
        </DataView>
      </Section>
    </div>
  );
}

function CraftTable({ items }: { items: Craftable[] }) {
  return (
    <TableScroll label="生産アイテムの表">
      <table className={`${common.table} ${common.tableWide}`}>
        <thead>
          <tr>
            <th scope="col">アイテム名</th>
            <th scope="col">説明</th>
            <th scope="col">必要素材</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id}>
              <th scope="row">{item.name}</th>
              <td>{item.description || '準備中'}</td>
              <td>{item.materials || '準備中'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableScroll>
  );
}
