import { useSearchParams } from 'react-router';
import { NewsList } from '../components/news/NewsList';
import common from '../components/ui/common.module.css';
import { DataView } from '../components/ui/DataView';
import { Empty } from '../components/ui/Empty';
import { PageHeader } from '../components/ui/PageHeader';
import { Skeleton } from '../components/ui/Skeleton';
import { getPublishedNews } from '../data/api';
import { NEWS_CATEGORIES, type News } from '../data/types';
import { useData } from '../data/useData';
import { usePageMeta } from '../lib/usePageMeta';
import pageStyles from './page.module.css';
import styles from './NewsListPage.module.css';

const PER_PAGE = 10;

export default function NewsListPage() {
  usePageMeta('お知らせ', 'AMEMARU: LOST CONNECTION のサーバーとサイトのお知らせ。');
  const news = useData('news', getPublishedNews);
  const [params, setParams] = useSearchParams();
  const category = params.get('category') ?? '';
  const page = Math.max(1, Number(params.get('page')) || 1);

  const select = (next: string) => {
    const nextParams = new URLSearchParams();
    if (next) nextParams.set('category', next);
    setParams(nextParams);
  };

  const goTo = (nextPage: number) => {
    const nextParams = new URLSearchParams(params);
    nextParams.set('page', String(nextPage));
    setParams(nextParams);
    document.getElementById('news-list')?.scrollIntoView({ block: 'start' });
  };

  return (
    <>
      <PageHeader en="NEWS" title="お知らせ" />
      <div className={`container ${pageStyles.body}`}>
        <div className={styles.layout}>
          <ul className={common.chips} aria-label="カテゴリーで絞り込む">
            <li>
              <button type="button" className={common.chip} aria-pressed={category === ''} onClick={() => select('')}>
                すべて
              </button>
            </li>
            {NEWS_CATEGORIES.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  className={common.chip}
                  aria-pressed={category === c.id}
                  onClick={() => select(c.id)}
                >
                  {c.label}
                </button>
              </li>
            ))}
          </ul>

          <div id="news-list">
            <DataView state={news} skeleton={<Skeleton lines={8} />}>
              {(items) => <Paged items={items} category={category} page={page} onPage={goTo} />}
            </DataView>
          </div>
        </div>
      </div>
    </>
  );
}

function Paged({
  items,
  category,
  page,
  onPage,
}: {
  items: News[];
  category: string;
  page: number;
  onPage: (page: number) => void;
}) {
  const filtered = category ? items.filter((n) => n.category === category) : items;
  if (filtered.length === 0) return <Empty title="お知らせはありません" message="このカテゴリーのお知らせは、まだありません。" />;

  const pages = Math.ceil(filtered.length / PER_PAGE);
  const current = Math.min(page, pages);
  const shown = filtered.slice((current - 1) * PER_PAGE, current * PER_PAGE);

  return (
    <div className={styles.paged}>
      <p className={common.muted} aria-live="polite">
        {filtered.length}件中 {(current - 1) * PER_PAGE + 1}〜{(current - 1) * PER_PAGE + shown.length}件
      </p>
      <NewsList items={shown} />
      {pages > 1 && (
        <nav aria-label="ページ" className={styles.pager}>
          <button type="button" className="button" disabled={current <= 1} onClick={() => onPage(current - 1)}>
            前へ
          </button>
          <span>
            {current} / {pages}
          </span>
          <button type="button" className="button" disabled={current >= pages} onClick={() => onPage(current + 1)}>
            次へ
          </button>
        </nav>
      )}
    </div>
  );
}
