import type { ReactNode } from 'react';
import styles from '../../pages/page.module.css';

interface SectionProps {
  id?: string;
  title: string;
  /** 見出しの右に小さく出す英語（飾り） */
  en?: string;
  children: ReactNode;
}

/** ページの中の1つのまとまり（見出し付き） */
export function Section({ id, title, en, children }: SectionProps) {
  const headingId = id ? `${id}-title` : undefined;
  return (
    <section id={id} className={styles.section} aria-labelledby={headingId}>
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
