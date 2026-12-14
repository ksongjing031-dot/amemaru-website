import { Link } from 'react-router';
import { NEWS_CATEGORIES, NEWS_PRIORITIES, type News } from '../../data/types';
import { formatDate } from '../../lib/date';
import common from '../ui/common.module.css';
import styles from './NewsList.module.css';

export function categoryLabel(category: string): string {
  return NEWS_CATEGORIES.find((c) => c.id === category)?.label ?? 'お知らせ';
}

export function PriorityBadge({ priority }: { priority: News['priority'] }) {
  if (priority === 'normal') return null;
  const label = NEWS_PRIORITIES.find((p) => p.id === priority)?.label;
  return <span className={`${common.badge} ${priority === 'urgent' ? common.badgeDanger : common.badgeGold}`}>{label}</span>;
}

/** お知らせの一覧（新しい順に並べたものを渡す） */
export function NewsList({ items }: { items: News[] }) {
  return (
    <ul className={styles.list}>
      {items.map((news) => (
        <li key={news.id} className={styles.item} data-priority={news.priority}>
          <Link to={`/news/${news.id}`} className={styles.link}>
            <span className={styles.meta}>
              <time dateTime={news.publishAt.toISOString()} className={styles.date}>
                {formatDate(news.publishAt)}
              </time>
              <span className={common.badge}>{categoryLabel(news.category)}</span>
              <PriorityBadge priority={news.priority} />
              {news.pinned && <span className={`${common.badge} ${common.badgeBlue}`}>固定</span>}
            </span>
            <span className={styles.title}>{news.title}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
