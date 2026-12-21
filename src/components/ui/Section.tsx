import type { ReactNode } from 'react';
import styles from '../../pages/page.module.css';

interface SectionProps {
  id?: string;
  title: string;
  /** 見出しの右に小さく出す英語（飾り） */
  en?: string;
  /** 白い枠で囲む（長い文章を読みやすくする。RULES の章と同じ見た目） */
  boxed?: boolean;
  children: ReactNode;
}

/** ページの中の1つのまとまり（見出し付き） */
export function Section({ id, title, en, boxed = false, children }: SectionProps) {
  const headingId = id ? `${id}-title` : undefined;
  const className = boxed ? `${styles.section} ${styles.sectionBoxed}` : styles.section;
  return (
    <section id={id} className={className} aria-labelledby={headingId}>
      <h2 id={headingId} className={styles.sectionTitle}>
        <span>{title}</span>
        {en && (
          <span className={styles.en} aria-hidden="true">
            {en}
          </span>
        )}
      </h2>
      {children}
    </section>
  );
}
