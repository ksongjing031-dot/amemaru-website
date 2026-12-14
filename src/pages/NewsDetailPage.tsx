import { Link, useParams } from 'react-router';
import { categoryLabel, PriorityBadge } from '../components/news/NewsList';
import common from '../components/ui/common.module.css';
import { DataView } from '../components/ui/DataView';
import { Empty } from '../components/ui/Empty';
import { Markdown } from '../components/ui/Markdown';
import { PageHeader } from '../components/ui/PageHeader';
import { Skeleton } from '../components/ui/Skeleton';
import { getNews } from '../data/api';
import { useData } from '../data/useData';
import { formatDateTime } from '../lib/date';
import { usePageMeta } from '../lib/usePageMeta';
import pageStyles from './page.module.css';
import styles from './NewsDetailPage.module.css';

export default function NewsDetailPage() {
  const { id = '' } = useParams();
  const news = useData(`news/${id}`, () => getNews(id));
  const item = news.status === 'success' ? news.data : null;
  usePageMeta(item?.title ?? 'お知らせ', item ? `${categoryLabel(item.category)}のお知らせ：${item.title}` : undefined);

  return (
    <>
      <PageHeader en="NEWS" title="お知らせ" />
      <div className={`container ${pageStyles.body}`}>
        <DataView
          state={news}
          skeleton={<Skeleton lines={6} />}
          empty={
            <Empty
              title="お知らせが見つかりません"
              message="削除されたか、まだ公開されていない可能性があります。"
            />
          }
        >
          {(n) => (
            <article className={styles.article}>
              <header className={styles.header}>
                <div className={styles.meta}>
                  <time dateTime={n.publishAt.toISOString()}>{formatDateTime(n.publishAt)}</time>
                  <span className={common.badge}>{categoryLabel(n.category)}</span>
                  <PriorityBadge priority={n.priority} />
                </div>
                <h2 className={styles.title}>{n.title}</h2>
              </header>
              <Markdown source={n.body} />
            </article>
          )}
        </DataView>
        <Link to="/news" className={common.backLink}>
          ← お知らせの一覧へ戻る
        </Link>
      </div>
    </>
  );
}
