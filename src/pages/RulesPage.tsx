import { TableScroll } from '../components/ui/TableScroll';
import common from '../components/ui/common.module.css';
import { DataView } from '../components/ui/DataView';
import { Markdown } from '../components/ui/Markdown';
import { PageHeader } from '../components/ui/PageHeader';
import { Section } from '../components/ui/Section';
import { Skeleton } from '../components/ui/Skeleton';
import { Toc } from '../components/ui/Toc';
import { getRuleSections, getSiteContent } from '../data/api';
import { useData } from '../data/useData';
import { formatDate } from '../lib/date';
import { usePageMeta } from '../lib/usePageMeta';
import pageStyles from './page.module.css';
import styles from './RulesPage.module.css';

export default function RulesPage() {
  usePageMeta('サーバールール', 'AMEMARU: LOST CONNECTION のサーバールール・禁止事項・ペナルティ。');
  const sections = useData('ruleSections', getRuleSections);
  const penalties = useData('siteContent/penalties', () => getSiteContent('penalties'));
  const meta = useData('siteContent/rulesMeta', () => getSiteContent('rulesMeta'));

  const lastUpdated = meta.status === 'success' ? meta.data?.lastUpdatedAt : undefined;
  const tocItems = [
    ...(sections.status === 'success' ? sections.data.map((s) => ({ id: `rule-${s.id}`, label: s.title })) : []),
    { id: 'penalties', label: 'ペナルティ' },
  ];

  return (
    <>
      <PageHeader
        en="RULES"
        title="サーバールール"
        lead={
          lastUpdated && (
            <span className={styles.updated}>
              最終更新日：<time dateTime={lastUpdated.toISOString()}>{formatDate(lastUpdated)}</time>
            </span>
          )
        }
      />
      <div className={`container ${pageStyles.body}`}>
        {sections.status === 'success' && sections.data.length > 0 && <Toc items={tocItems} />}

        <DataView state={sections} isEmpty={(list) => list.length === 0} skeleton={<Skeleton lines={8} />}>
          {(list) => (
            <div className={styles.sections}>
              {list.map((section, index) => (
                <section key={section.id} id={`rule-${section.id}`} className={styles.rule} aria-labelledby={`rule-${section.id}-title`}>
                  <h2 id={`rule-${section.id}-title`} className={styles.ruleTitle}>
                    <span className={styles.ruleNumber} aria-hidden="true">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    {section.title}
                  </h2>
                  <Markdown source={section.body} />
                </section>
              ))}
            </div>
          )}
        </DataView>

        <Section id="penalties" title="ペナルティ" en="PENALTY">
          <DataView state={penalties} isEmpty={(p) => !p.rows?.length} skeleton={<Skeleton lines={4} />}>
            {(p) => (
              <div className={styles.stack}>
                <TableScroll label="ペナルティの表">
                  <table className={`${common.table} ${common.tableWide}`}>
                    <thead>
                      <tr>
                        <th scope="col">段階</th>
                        <th scope="col">内容</th>
                        <th scope="col">説明</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(p.rows ?? []).map((row) => (
                        <tr key={`${row.level}-${row.name}`}>
                          <td>{row.level}</td>
                          <th scope="row">{row.name}</th>
                          <td>{row.description}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </TableScroll>
                <Markdown source={p.note} />
              </div>
            )}
          </DataView>
        </Section>
      </div>
    </>
  );
}
