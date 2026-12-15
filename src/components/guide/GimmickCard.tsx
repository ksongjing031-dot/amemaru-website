import { useState } from 'react';
import type { Gimmick } from '../../data/types';
import { safeStorage } from '../../lib/text';
import common from '../ui/common.module.css';
import { Markdown } from '../ui/Markdown';
import styles from './GimmickCard.module.css';

interface Revealed {
  hints: number;
  solution: boolean;
}

function storageKey(id: string) {
  return `amemaru:gimmick:${id}`;
}

function loadRevealed(id: string): Revealed {
  const raw = safeStorage.get(storageKey(id));
  if (!raw) return { hints: 0, solution: false };
  try {
    const value = JSON.parse(raw) as Partial<Revealed>;
    return { hints: Number(value.hints) || 0, solution: value.solution === true };
  } catch {
    return { hints: 0, solution: false };
  }
}

/**
 * ギミックの攻略（ネタバレ対策）
 * - 概要と発生条件は常に表示
 * - ヒントは1つずつ開く
 * - 攻略手順と正解は「ネタバレを表示する」を押すまで隠す（開いた状態は端末に記憶する）
 */
export function GimmickCard({ gimmick }: { gimmick: Gimmick }) {
  const [revealed, setRevealed] = useState<Revealed>(() => loadRevealed(gimmick.id));
  const hints = gimmick.hints ?? [];
  const hasSpoiler = Boolean(gimmick.steps || gimmick.solution);

  const update = (next: Revealed) => {
    setRevealed(next);
    safeStorage.set(storageKey(gimmick.id), JSON.stringify(next));
  };

  return (
    <article id={`gimmick-${gimmick.id}`} className={`${common.card} ${styles.card}`} aria-labelledby={`gimmick-${gimmick.id}-title`}>
      <h3 id={`gimmick-${gimmick.id}-title`} className={common.cardTitle}>
        {gimmick.name}
      </h3>

      <dl className={styles.facts}>
        <div>
          <dt>概要</dt>
          <dd>{gimmick.summary || <span className={common.muted}>準備中</span>}</dd>
        </div>
        <div>
          <dt>発生条件</dt>
          <dd>{gimmick.trigger || <span className={common.muted}>準備中</span>}</dd>
        </div>
      </dl>

      {hints.length > 0 && (
        <div className={styles.hints}>
          <ol className={styles.hintList}>
            {hints.slice(0, revealed.hints).map((hint, index) => (
              <li key={index} className={styles.hint}>
                <span className={styles.hintLabel}>ヒント{index + 1}</span>
                <span>{hint}</span>
              </li>
            ))}
          </ol>
          {revealed.hints < hints.length && (
            <button type="button" className="button" onClick={() => update({ ...revealed, hints: revealed.hints + 1 })}>
              ヒント{revealed.hints + 1}を見る（全{hints.length}つ）
            </button>
          )}
        </div>
      )}

      {hasSpoiler && (
        <div className={styles.spoiler}>
          {revealed.solution ? (
            <>
              {gimmick.steps && (
                <div className={styles.spoilerBlock}>
                  <p className={styles.spoilerTitle}>攻略手順</p>
                  <Markdown source={gimmick.steps} />
                </div>
              )}
              {gimmick.solution && (
                <div className={styles.spoilerBlock}>
                  <p className={styles.spoilerTitle}>正解</p>
                  <Markdown source={gimmick.solution} />
                </div>
              )}
              <button type="button" className={`button ${styles.hide}`} onClick={() => update({ ...revealed, solution: false })}>
                ネタバレを隠す
              </button>
            </>
          ) : (
            <button type="button" className={`button ${styles.reveal}`} onClick={() => update({ ...revealed, solution: true })}>
              ネタバレを表示する（攻略手順と正解）
            </button>
          )}
        </div>
      )}
    </article>
  );
}
