import { useState } from 'react';
import { Link } from 'react-router';
import common from '../components/ui/common.module.css';
import { DataView } from '../components/ui/DataView';
import { Empty } from '../components/ui/Empty';
import { PageHeader } from '../components/ui/PageHeader';
import { Section } from '../components/ui/Section';
import { Skeleton } from '../components/ui/Skeleton';
import { getSystems } from '../data/api';
import { SYSTEM_CATEGORIES, type GameSystem } from '../data/types';
import { useData } from '../data/useData';
import { plainText } from '../lib/text';
import { usePageMeta } from '../lib/usePageMeta';
import pageStyles from './page.module.css';
import styles from './SystemListPage.module.css';

export default function SystemListPage() {
  usePageMeta('システム', 'AMEMARU: LOST CONNECTION のゲームシステムの説明。');
  const systems = useData('systems', getSystems);
  const [keyword, setKeyword] = useState('');

  return (
    <>
      <PageHeader en="SYSTEM" title="システム" />
      <div className={`container ${pageStyles.body}`}>
        <div className={styles.search}>
          <label htmlFor="system-search" className={common.muted}>
            キーワードで探す
          </label>
          <input
            id="system-search"
            type="search"
            className={common.input}
            placeholder="例：パーティ"
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
          />
        </div>
        <DataView state={systems} isEmpty={(list) => list.length === 0} skeleton={<Skeleton variant="card" count={6} />}>
          {(list) => <Grouped systems={list} keyword={keyword} />}
        </DataView>
      </div>
    </>
  );
}

function Grouped({ systems, keyword }: { systems: GameSystem[]; keyword: string }) {
  const words = keyword.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matched = systems.filter((s) => {
    const text = `${s.name} ${plainText(s.summary)}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });

  if (matched.length === 0) {
    return <Empty title="見つかりませんでした" message="別のキーワードで探してみてください。" />;
  }

  return (
    <>
      <p className={common.muted} aria-live="polite">
        {matched.length}件
      </p>
      {SYSTEM_CATEGORIES.map((category) => {
        const items = matched.filter((s) => s.category === category.id);
        if (items.length === 0) return null;
        return (
          <Section key={category.id} id={`category-${category.id}`} title={category.label}>
            <ul className={`${common.grid} ${styles.list}`}>
              {items.map((system) => (
                <li key={system.id}>
                  <Link to={`/system/${system.id}`} className={`${common.card} ${styles.card}`}>
                    <h3 className={common.cardTitle}>{system.name}</h3>
                    <p className={common.muted}>{plainText(system.summary) || '準備中'}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </Section>
        );
      })}
    </>
  );
}
