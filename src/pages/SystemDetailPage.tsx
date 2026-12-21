import { Link, useParams } from 'react-router';
import common from '../components/ui/common.module.css';
import { DataView } from '../components/ui/DataView';
import { Empty } from '../components/ui/Empty';
import { Markdown } from '../components/ui/Markdown';
import { PageHeader } from '../components/ui/PageHeader';
import { ImageOrPlaceholder } from '../components/ui/Placeholder';
import { Section } from '../components/ui/Section';
import { Skeleton } from '../components/ui/Skeleton';
import { Toc } from '../components/ui/Toc';
import { getSystem } from '../data/api';
import { SYSTEM_CATEGORIES, type GameSystem } from '../data/types';
import { useData } from '../data/useData';
import { plainText } from '../lib/text';
import { usePageMeta } from '../lib/usePageMeta';
import pageStyles from './page.module.css';

const PARTS: Array<{ key: keyof Pick<GameSystem, 'summary' | 'specification' | 'usage' | 'notes'>; id: string; title: string; en: string }> = [
  { key: 'summary', id: 'summary', title: '概要', en: 'OVERVIEW' },
  { key: 'specification', id: 'specification', title: '詳しい仕様', en: 'DETAILS' },
  { key: 'usage', id: 'usage', title: '使い方', en: 'HOW TO' },
  { key: 'notes', id: 'notes', title: '注意事項', en: 'NOTES' },
];

export default function SystemDetailPage() {
  const { slug = '' } = useParams();
  const system = useData(`systems/${slug}`, () => getSystem(slug));
  const data = system.status === 'success' ? system.data : null;
  usePageMeta(data?.name ?? 'システム', data ? plainText(data.summary).slice(0, 120) : undefined);

  return (
    <>
      <PageHeader
        en="SYSTEM"
        title={data?.name ?? 'システム'}
        lead={data ? SYSTEM_CATEGORIES.find((c) => c.id === data.category)?.label : undefined}
      />
      <div className={`container ${pageStyles.body}`}>
        <DataView
          state={system}
          skeleton={<Skeleton lines={8} />}
          empty={<Empty title="システムが見つかりません" message="まだ公開されていない可能性があります。" />}
        >
          {(s) => (
            <>
              <Toc
                items={[
                  ...PARTS.map((p) => ({ id: p.id, label: p.title })),
                  ...(s.images?.length ? [{ id: 'images', label: '画像' }] : []),
                ]}
              />
              <div className={pageStyles.boxStack}>
                {PARTS.map((part) => (
                  <Section key={part.id} id={part.id} title={part.title} en={part.en} boxed>
                    {s[part.key] ? <Markdown source={s[part.key]} /> : <Empty compact />}
                  </Section>
                ))}
                {s.images && s.images.length > 0 && (
                  <Section id="images" title="画像" en="IMAGES" boxed>
                    <div className={common.grid}>
                      {s.images.map((image) => (
                        <ImageOrPlaceholder key={image.url} src={image.url} alt={image.alt ?? s.name} />
                      ))}
                    </div>
                  </Section>
                )}
              </div>
            </>
          )}
        </DataView>
        <Link to="/system" className={common.backLink}>
          システムの一覧へ戻る
        </Link>
      </div>
    </>
  );
}
