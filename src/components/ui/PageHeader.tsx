import type { ReactNode } from 'react';
import styles from './PageHeader.module.css';

interface PageHeaderProps {
  /** 英語の見出し（飾り。例：NEWS） */
  en: string;
  /** 日本語の見出し（ページの h1） */
  title: string;
  /** 見出しの下の短い説明 */
  lead?: ReactNode;
}

/** 各ページの上部の見出し */
export function PageHeader({ en, title, lead }: PageHeaderProps) {
  return (
    <div className={styles.header}>
      <div className="container">
        <p className={styles.en} aria-hidden="true">
          {en}
        </p>
        <h1 className={styles.title}>{title}</h1>
        {lead && <div className={styles.lead}>{lead}</div>}
      </div>
    </div>
  );
}
