import styles from './common.module.css';

export interface TocItem {
  id: string;
  label: string;
}

/** ページ内の目次（ページ内リンク） */
export function Toc({ items }: { items: TocItem[] }) {
  if (items.length === 0) return null;
  return (
    <nav className={styles.toc} aria-label="このページの目次">
      <p className={styles.tocTitle} aria-hidden="true">
        CONTENTS
      </p>
      <ol className={styles.tocList}>
        {items.map((item) => (
          <li key={item.id}>
            <a href={`#${item.id}`}>{item.label}</a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
