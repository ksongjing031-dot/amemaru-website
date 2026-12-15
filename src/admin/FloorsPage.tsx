import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Skeleton } from '../components/ui/Skeleton';
import { plannedDateOf } from '../data/floors';
import type { ScheduleContent } from '../data/types';
import { formatDateTime } from '../lib/date';
import { usePageMeta } from '../lib/usePageMeta';
import { listDocs, listWhere, readDoc, serverTimestamp, updateMany, type AdminDoc } from './adminFirebase';
import { StatusBadge } from './CollectionPage';
import { fromLocalInput, toLocalInput } from './fields';
import styles from './admin.module.css';

interface FloorRow {
  floor: AdminDoc;
  detail: AdminDoc | null;
}

/**
 * 階・詳細・その階のボスとギミックの解放の状態を、まとめて切り替える（すべて成功するか、すべて失敗する）
 * - 未解放：announced = false
 * - 解放予定：announced = true、releaseAt は空か未来
 * - 解放済み：announced = true、releaseAt が今より前
 */
async function setFloorState(floorNumber: number, change: { announced: boolean; releaseAt: Date | null | 'now' }) {
  const releaseAt = change.releaseAt === 'now' ? serverTimestamp() : change.releaseAt;
  const data = { announced: change.announced, releaseAt };
  const [bosses, gimmicks] = await Promise.all([listWhere('bosses', 'floorNumber', floorNumber), listWhere('gimmicks', 'floorNumber', floorNumber)]);
  await updateMany([
    { path: `floors/${floorNumber}`, data: { ...data, number: floorNumber } },
    { path: `floorDetails/${floorNumber}`, data },
    ...bosses.map((b) => ({ path: b.path, data })),
    ...gimmicks.map((g) => ({ path: g.path, data })),
  ]);
  return bosses.length + gimmicks.length;
}

export default function FloorsPage() {
  usePageMeta('階層の解放');
  const [rows, setRows] = useState<FloorRow[] | null>(null);
  const [schedule, setSchedule] = useState<ScheduleContent | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<number | null>(null);
  const [now, setNow] = useState(0);

  const load = useCallback(async () => {
    try {
      const [floors, details, sched] = await Promise.all([listDocs('floors'), listDocs('floorDetails'), readDoc('siteContent/schedule')]);
      setSchedule(sched as unknown as ScheduleContent | null);
      setNow(Date.now());
      setRows(
        floors
          .sort((a, b) => Number(a.number ?? a.id) - Number(b.number ?? b.id))
          .map((floor) => ({ floor, detail: details.find((d) => d.id === floor.id) ?? null })),
      );
    } catch (e) {
      setError(`読み込めませんでした：${e instanceof Error ? e.message : String(e)}`);
    }
  }, []);

  useEffect(() => {
    // 階の一覧を読み込む
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const act = async (n: number, label: string, change: Parameters<typeof setFloorState>[1]) => {
    if (!window.confirm(`${n}階を「${label}」にします。ボスとギミックもまとめて切り替わります。よろしいですか？`)) return;
    setBusy(n);
    setError('');
    setMessage('');
    try {
      const related = await setFloorState(n, change);
      setMessage(`${n}階を「${label}」にしました（ボス・ギミック ${related}件も一緒に切り替えました）。`);
      await load();
    } catch (e) {
      setError(`切り替えられませんでした：${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(null);
    }
  };

  const saveExtra = async (n: number, data: Record<string, unknown>) => {
    setBusy(n);
    try {
      await updateMany([{ path: `floors/${n}`, data }]);
      setMessage(`${n}階の表示を保存しました。`);
      await load();
    } catch (e) {
      setError(`保存できませんでした：${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className={styles.page}>
      <Link to="/admin">← 管理画面のトップへ</Link>
      <h1 className={styles.title}>階層の解放</h1>
      <div className={styles.notice}>
        <p>ゲーム内で階を解放したら、その階の「今すぐ解放する」を押してください。解放日時が決まっていれば、予約もできます。</p>
        <p>予定日は表示用です。予定日を過ぎても自動では公開されません。予定日は「日程設定」の1日目の日付から計算されます（階ごとに上書きもできます）。</p>
      </div>
      {message && <p className={styles.success}>{message}</p>}
      {error && <p className={styles.errorBox}>{error}</p>}
      {!rows && !error && <Skeleton lines={8} />}
      {rows && rows.length === 0 && <p className={styles.help}>階のデータがまだありません。初期データ（Seed）を入れてください。</p>}
      {rows && rows.length > 0 && (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">階</th>
                <th scope="col">状態</th>
                <th scope="col">予定日・公開日時</th>
                <th scope="col">操作</th>
                <th scope="col">解放予定のときの表示名・予定日の上書き</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ floor, detail }) => (
                <FloorRowView
                  key={floor.id}
                  floor={floor}
                  detail={detail}
                  schedule={schedule}
                  busy={busy === Number(floor.id)}
                  now={now}
                  onAct={act}
                  onSaveExtra={saveExtra}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function FloorRowView({
  floor,
  detail,
  schedule,
  busy,
  now,
  onAct,
  onSaveExtra,
}: {
  now: number;
  floor: AdminDoc;
  detail: AdminDoc | null;
  schedule: ScheduleContent | null;
  busy: boolean;
  onAct: (n: number, label: string, change: Parameters<typeof setFloorState>[1]) => void;
  onSaveExtra: (n: number, data: Record<string, unknown>) => void;
}) {
  const n = Number(floor.number ?? floor.id);
  const releaseAt = floor.releaseAt instanceof Date ? floor.releaseAt : null;
  const planned = plannedDateOf({ number: n, plannedDate: floor.plannedDate instanceof Date ? floor.plannedDate : null }, schedule);
  const [reserve, setReserve] = useState(toLocalInput(releaseAt ?? planned));
  const [displayName, setDisplayName] = useState(String(floor.displayName ?? ''));
  const [plannedOverride, setPlannedOverride] = useState(toLocalInput(floor.plannedDate));

  return (
    <tr>
      <th scope="row">
        {n}階
        <div className={styles.help}>{String(detail?.name ?? '')}</div>
      </th>
      <td>
        <StatusBadge data={floor} now={now} />
      </td>
      <td className={styles.help}>
        <div>予定：{planned ? formatDateTime(planned) : '近日解放'}</div>
        <div>公開：{releaseAt ? formatDateTime(releaseAt) : '—'}</div>
      </td>
      <td>
        <div className={styles.row}>
          <button type="button" className="button button--primary" disabled={busy} onClick={() => onAct(n, '解放済み（今すぐ）', { announced: true, releaseAt: 'now' })}>
            今すぐ解放する
          </button>
          <button type="button" className={styles.small} disabled={busy} onClick={() => onAct(n, '解放予定', { announced: true, releaseAt: null })}>
            解放予定にする
          </button>
          <button type="button" className={styles.small} disabled={busy} onClick={() => onAct(n, '未解放', { announced: false, releaseAt: null })}>
            未解放にする
          </button>
        </div>
        <div className={styles.row} style={{ marginTop: 'var(--space-2)' }}>
          <input type="datetime-local" className={styles.input} style={{ width: 'auto' }} value={reserve} onChange={(e) => setReserve(e.target.value)} aria-label={`${n}階の公開日時の予約`} />
          <button
            type="button"
            className={styles.small}
            disabled={busy || !fromLocalInput(reserve)}
            onClick={() => onAct(n, `${reserve.replace('T', ' ')} に解放（予約）`, { announced: true, releaseAt: fromLocalInput(reserve) })}
          >
            この日時に予約
          </button>
        </div>
      </td>
      <td>
        <div className={styles.field}>
          <input className={styles.input} placeholder="空なら ???" value={displayName} onChange={(e) => setDisplayName(e.target.value)} aria-label={`${n}階の表示名`} />
          <input type="datetime-local" className={styles.input} value={plannedOverride} onChange={(e) => setPlannedOverride(e.target.value)} aria-label={`${n}階の予定日の上書き`} />
          <button
            type="button"
            className={styles.small}
            disabled={busy}
            onClick={() => onSaveExtra(n, { displayName, plannedDate: fromLocalInput(plannedOverride) })}
          >
            表示を保存
          </button>
        </div>
      </td>
    </tr>
  );
}
