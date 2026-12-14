import { DataView } from '../components/ui/DataView';
import { Markdown } from '../components/ui/Markdown';
import { PageHeader } from '../components/ui/PageHeader';
import { Skeleton } from '../components/ui/Skeleton';
import { getSiteContent } from '../data/api';
import { useData } from '../data/useData';
import { formatDate } from '../lib/date';
import { usePageMeta } from '../lib/usePageMeta';
import common from '../components/ui/common.module.css';
import pageStyles from './page.module.css';

export default function PrivacyPage() {
  usePageMeta('プライバシーポリシー', 'AMEMARU: LOST CONNECTION 公式サイトの個人情報の取り扱いについて。');
  const privacy = useData('siteContent/privacy', () => getSiteContent('privacy'));

  return (
    <>
      <PageHeader en="PRIVACY" title="プライバシーポリシー" />
      <div className={`container ${pageStyles.body}`}>
        <DataView state={privacy} isEmpty={(p) => !p.body} skeleton={<Skeleton lines={10} />}>
          {(p) => (
            <article style={{ display: 'grid', gap: 'var(--space-4)', maxWidth: '48rem' }}>
              <Markdown source={p.body} />
              {p.updatedAt && <p className={common.muted}>最終更新日：{formatDate(p.updatedAt)}</p>}
            </article>
          )}
        </DataView>
      </div>
    </>
  );
}
