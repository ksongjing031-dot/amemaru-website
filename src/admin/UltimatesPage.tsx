import { Fragment, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Skeleton } from '../components/ui/Skeleton';
import type { ScheduleContent } from '../data/types';
import { dateOfDay, dayNumberOf, formatDateTime } from '../lib/date';
import { usePageMeta } from '../lib/usePageMeta';
import { listDocs, readDoc, updateMany, type AdminDoc } from './adminFirebase';
import { StatusBadge } from './CollectionPage';
import { fromLocalInput, toLocalInput } from './fields';
import { COLLECTIONS, type FieldDef } from './schema';
import { findNameHits, isPublicOrScheduled, isVisibleNow, replaceNames, type NameHit } from './ultimates';
import styles from './admin.module.css';

/** 初めに入れておく日（依頼者の指定：奥義は10日目から） */
const DEFAULT_DAY = 10;

interface Row {
  job: AdminDoc;
  skill: AdminDoc;
}

/** 同じドキュメントの同じ項目の見つかったところ（まとめて置き換える） */
interface HitGroup {
  path: string;
  key: string;
  label: string;
  hits: NameHit[];
  original: unknown;
}

interface Loaded {
  rows: Row[];
  groups: HitGroup[];
  hiddenNames: string[];
  schedule: ScheduleContent | null;
  now: number;
}

const byOrder = (a: AdminDoc, b: AdminDoc) => Number(a.order ?? 0) - Number(b.order ?? 0);

/** 項目の場所（gauge.description）を、管理画面の項目名（ゲージ › 説明）にする */
function placeLabel(fields: FieldDef[], where: string): string {
  const parts: string[] = [];
  let current: FieldDef[] | undefined = fields;
  for (const segment of where.split('.')) {
    if (/^\d+$/.test(segment)) {
      parts.push(`${Number(segment) + 1}つ目`);
      continue;
    }
    const field: FieldDef | undefined = current?.find((f) => f.key === segment);
    parts.push(field?.label ?? segment);
    current = field?.fields;
  }
  return parts.join(' › ');
}

async function loadAll(): Promise<Loaded> {
  const [jobs, schedule] = await Promise.all([listDocs('jobs'), readDoc('siteContent/schedule')]);
  const combat = jobs.filter((job) => job.type !== 'craft').sort(byOrder);
  const skillLists = await Promise.all(combat.map((job) => listDocs(`jobs/${job.id}/skills`)));
  const rows = combat.flatMap((job, i) =>
    skillLists[i]
      .filter((skill) => skill.ultimate === true)
      .sort(byOrder)
      .map((skill) => ({ job, skill })),
  );

  // まだ出ていない奥義の名前が、先に公開される文章（職業・ほかのスキル）に入っていないか
  const now = Date.now();
  const hiddenNames = rows.filter((row) => !isVisibleNow(row.skill, now)).map((row) => String(row.skill.name ?? ''));
  const ultimatePaths = new Set(rows.map((row) => row.skill.path));
  const jobOf = new Map(combat.map((job, i) => [job.id, { job, skills: skillLists[i] }]));
  const candidates = [
    ...jobs.filter(isPublicOrScheduled),
    ...skillLists.flat().filter((skill) => !ultimatePaths.has(skill.path) && isPublicOrScheduled(skill)),
  ];
  const docOf = new Map(candidates.map((d) => [d.path, d]));
  const groups = new Map<string, HitGroup>();
  for (const hit of findNameHits(candidates, hiddenNames)) {
    const id = `${hit.path}#${hit.key}`;
    const doc = docOf.get(hit.path)!;
    if (!groups.has(id)) {
      const isSkill = hit.path.includes('/skills/');
      const jobName = String(jobOf.get(hit.path.split('/')[1])?.job.nameJa ?? hit.path.split('/')[1]);
      groups.set(id, {
        path: hit.path,
        key: hit.key,
        label: isSkill ? `職業「${jobName}」のスキル「${String(doc.name ?? doc.id)}」` : `職業「${String(doc.nameJa ?? doc.id)}」`,
        hits: [],
        original: doc[hit.key],
      });
    }
    groups.get(id)!.hits.push(hit);
  }
  return { rows, groups: [...groups.values()], hiddenNames, schedule: schedule as unknown as ScheduleContent | null, now };
}

/** 文章の中の名前に印を付ける */
function Marked({ text, names }: { text: string; names: string[] }) {
  if (names.length === 0) return <>{text}</>;
  const pattern = new RegExp(`(${names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`);
  return (
    <>
      {text.split(pattern).map((part, i) => (names.includes(part) ? <mark key={i}>{part}</mark> : <Fragment key={i}>{part}</Fragment>))}
    </>
  );
}

export default function UltimatesPage() {
  usePageMeta('奥義の公開');
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [day, setDay] = useState(DEFAULT_DAY);
  const [time, setTime] = useState('');
  const [reserve, setReserve] = useState('');

  const load = useCallback(async () => {
    try {
      const result = await loadAll();
      setLoaded(result);
      const first = result.rows.find((row) => row.skill.publishAt instanceof Date)?.skill.publishAt;
      setTime((prev) => prev || result.schedule?.floorReleaseTime || '18:00');
      setReserve((prev) => prev || toLocalInput(first));
    } catch (e) {
      setError(`読み込めませんでした：${e instanceof Error ? e.message : String(e)}`);
    }
  }, []);

  useEffect(() => {
    // 奥義の一覧を読み込む
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const rows = loaded?.rows ?? [];
  const schedule = loaded?.schedule ?? null;

  /** 奥義をまとめて切り替える（すべて成功するか、すべて失敗する） */
  const act = async (label: string, data: Record<string, unknown>) => {
    if (!window.confirm(`奥義 ${rows.length}件を「${label}」にします。よろしいですか？`)) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await updateMany(rows.map((row) => ({ path: row.skill.path, data })));
      setMessage(`奥義 ${rows.length}件を「${label}」にしました。`);
      await load();
    } catch (e) {
      setError(`切り替えられませんでした：${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  /** 文章の中の奥義の名前を「奥義」に置き換えて保存する */
  const fix = async (group: HitGroup) => {
    if (!loaded) return;
    if (!window.confirm(`${group.label}の文章の、奥義の名前を「奥義」に置き換えて保存します。よろしいですか？`)) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await updateMany([{ path: group.path, data: { [group.key]: replaceNames(group.original, loaded.hiddenNames) } }]);
      setMessage(`${group.label}の文章を直しました。`);
      await load();
    } catch (e) {
      setError(`保存できませんでした：${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  let dayDate: Date | null = null;
  if (schedule?.day1Date && Number.isInteger(day) && day >= 1 && /^\d{2}:\d{2}$/.test(time)) {
    dayDate = dateOfDay(schedule.day1Date, day, time);
  }
  const reserveDate = fromLocalInput(reserve);
  const dayLabel = (date: unknown) => {
    if (!(date instanceof Date) || !schedule?.day1Date) return '';
    const n = dayNumberOf(schedule.day1Date, date);
    return n >= 1 ? `（${n}日目）` : '（1日目より前）';
  };

  return (
    <div className={styles.page}>
      <Link to="/admin">← 管理画面のトップへ</Link>
      <h1 className={styles.title}>奥義の公開</h1>
      <div className={styles.notice}>
        <p>奥義は、公開日時になるまでサイトに出ません（通信上も読めません）。公開日時を過ぎると、デプロイや操作なしで、職業のページに自動で出ます。</p>
        <p>ここでの切り替えは、すべての職業の奥義にまとめて効きます。1つずつ変えるときは、職業の一覧の「スキル」から編集します。</p>
      </div>
      {message && (
        <p className={styles.success} role="status">
          {message}
        </p>
      )}
      {error && <p className={styles.errorBox}>{error}</p>}
      {!loaded && !error && <Skeleton lines={8} />}

      {loaded && rows.length === 0 && (
        <p className={styles.help}>奥義のデータがありません。スキルの編集で「奥義」にチェックを入れたものが、ここに出ます。</p>
      )}

      {loaded && rows.length > 0 && (
        <>
          <section className={styles.form} aria-labelledby="ultimates-actions">
            <h2 id="ultimates-actions" className={styles.label}>
              公開日時を決める（奥義 {rows.length}件まとめて）
            </h2>
            <div className={styles.row}>
              <label className={styles.row}>
                <input
                  type="number"
                  min={1}
                  className={styles.input}
                  style={{ width: '5rem' }}
                  value={Number.isNaN(day) ? '' : day}
                  onChange={(e) => setDay(e.target.valueAsNumber)}
                  aria-label="公開する日（何日目）"
                />
                日目の
              </label>
              <input type="time" className={styles.input} style={{ width: 'auto' }} value={time} onChange={(e) => setTime(e.target.value)} aria-label="公開する時刻" />
              <span className={styles.help}>{dayDate ? `＝ ${formatDateTime(dayDate)}` : '「日程設定」で1日目の日付を入れると使えます'}</span>
              <button
                type="button"
                className="button button--primary"
                disabled={busy || !dayDate}
                onClick={() => dayDate && act(`${day}日目（${formatDateTime(dayDate)}）に公開（予約）`, { status: 'scheduled', publishAt: dayDate })}
              >
                {Number.isInteger(day) && day >= 1 ? `${day}日目に予約` : '予約'}
              </button>
            </div>
            <div className={styles.row}>
              <input
                type="datetime-local"
                className={styles.input}
                style={{ width: 'auto' }}
                value={reserve}
                onChange={(e) => setReserve(e.target.value)}
                aria-label="公開日時（日本時間）"
              />
              <button
                type="button"
                className={styles.small}
                disabled={busy || !reserveDate}
                onClick={() => reserveDate && act(`${formatDateTime(reserveDate)} に公開（予約）`, { status: 'scheduled', publishAt: reserveDate })}
              >
                この日時に予約
              </button>
            </div>
            <div className={styles.row}>
              <button type="button" className={styles.small} disabled={busy} onClick={() => act('公開（今すぐ）', { status: 'published', publishAt: null })}>
                今すぐ公開する
              </button>
              <button type="button" className={`${styles.small} ${styles.danger}`} disabled={busy} onClick={() => act('下書き（公開しない）', { status: 'draft' })}>
                下書きに戻す
              </button>
            </div>
          </section>

          {loaded.groups.length > 0 && (
            <section className={styles.warningBox} aria-labelledby="ultimates-leaks">
              <h2 id="ultimates-leaks" className={styles.label}>
                奥義より先に公開される文章に、奥義の名前が入っています
              </h2>
              <p>このままだと、奥義の公開日時より前に名前が見えてしまいます。「奥義」という言葉に置き換えられます。</p>
              <ul className={styles.leakList}>
                {loaded.groups.map((group) => (
                  <li key={`${group.path}#${group.key}`}>
                    <p>
                      <strong>{group.label}</strong>{' '}
                      <Link to={`/admin/d/${group.path}`} className={styles.help}>
                        編集の画面へ
                      </Link>
                    </p>
                    {group.hits.map((hit) => (
                      <div key={hit.where} className={styles.help}>
                        <p>
                          {placeLabel(group.path.includes('/skills/') ? COLLECTIONS.skills.fields : COLLECTIONS.jobs.fields, hit.where)}：
                          <Marked text={hit.text} names={hit.names} />
                        </p>
                        <p>置き換えたあと：{String(replaceNames(hit.text, loaded.hiddenNames))}</p>
                      </div>
                    ))}
                    <button type="button" className={styles.small} disabled={busy} onClick={() => fix(group)}>
                      「奥義」に置き換えて保存
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">職業</th>
                  <th scope="col">奥義</th>
                  <th scope="col">状態</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ job, skill }) => (
                  <tr key={skill.path}>
                    <td>{String(job.nameJa ?? job.id)}</td>
                    <td>
                      <Link to={`/admin/d/${skill.path}`}>{String(skill.name || skill.id)}</Link>
                    </td>
                    <td>
                      <StatusBadge data={skill} now={loaded.now} />
                      <span className={styles.help}>{skill.status === 'scheduled' ? dayLabel(skill.publishAt) : ''}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
