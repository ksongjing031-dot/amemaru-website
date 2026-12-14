import type { ReactNode } from 'react';
import { Empty } from '../components/ui/Empty';
import { PageHeader } from '../components/ui/PageHeader';
import { usePageMeta } from '../lib/usePageMeta';
import styles from './page.module.css';

interface StubPageProps {
  en: string;
  title: string;
  description?: string;
  lead?: ReactNode;
  children?: ReactNode;
}

/**
 * 中身を作る前のページ（フェーズ1の仮のページ）。
 * フェーズ2で、Firestore から読み込む本来のページに置き換える。
 */
export function StubPage({ en, title, description, lead, children }: StubPageProps) {
  usePageMeta(title, description);
  return (
    <>
      <PageHeader en={en} title={title} lead={lead} />
      <div className={`container ${styles.body}`}>{children ?? <Empty message="このページは準備中です。" />}</div>
    </>
  );
}
