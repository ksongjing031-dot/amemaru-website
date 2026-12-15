import { TableScroll } from '../components/ui/TableScroll';
import { Link } from 'react-router';
import common from '../components/ui/common.module.css';
import { CopyButton } from '../components/ui/CopyButton';
import { DataView } from '../components/ui/DataView';
import { Empty } from '../components/ui/Empty';
import { Markdown } from '../components/ui/Markdown';
import { PageHeader } from '../components/ui/PageHeader';
import { ImageOrPlaceholder } from '../components/ui/Placeholder';
import { Section } from '../components/ui/Section';
import { Skeleton } from '../components/ui/Skeleton';
import { Toc } from '../components/ui/Toc';
import { getFaqs, getModpackVersions, getSiteContent, pickLatestModpack } from '../data/api';
import type { ModpackVersion } from '../data/types';
import { useData } from '../data/useData';
import { formatDate } from '../lib/date';
import { usePageMeta } from '../lib/usePageMeta';
import pageStyles from './page.module.css';
import styles from './StartPage.module.css';

const TOC = [
  { id: 'download', label: 'MODパックのダウンロード' },
  { id: 'requirements', label: '必要なもの・推奨スペック' },
  { id: 'steps', label: '遊べるまでの手順' },
  { id: 'update', label: 'アップデートのしかた' },
  { id: 'faq', label: 'よくあるトラブル' },
];

export default function StartPage() {
  usePageMeta('はじめかた', 'AMEMARU: LOST CONNECTION を遊べるようになるまでの手順と、MODパックのダウンロード。');
  const modpacks = useData('modpackVersions', getModpackVersions);
  const start = useData('siteContent/start', () => getSiteContent('start'));
  const faqs = useData('faqs', getFaqs);

  return (
    <>
      <PageHeader en="START" title="はじめかた" lead="このページを上から順に進めると、サーバーに入れるようになります。" />
      <div className={`container ${pageStyles.body}`}>
        <Section id="download" title="MODパックのダウンロード" en="DOWNLOAD">
          <DataView
            state={modpacks}
            isEmpty={(list) => list.length === 0}
            empty={<Empty message="ダウンロードは準備中です。公開までお待ちください。" />}
            skeleton={<Skeleton lines={4} />}
          >
            {(list) => <Download versions={list} />}
          </DataView>
        </Section>

        <Toc items={TOC.slice(1)} />

        <Section id="requirements" title="必要なもの・推奨スペック" en="REQUIREMENTS">
          <DataView
            state={start}
            isEmpty={(s) => !s.requirements?.length && !s.recommendedRamGb && !s.ramNote}
            skeleton={<Skeleton lines={4} />}
          >
            {(s) => (
              <div className={styles.stack}>
                {s.requirements && s.requirements.length > 0 && (
                  <TableScroll label="必要な環境の表">
                    <table className={`${common.table} ${common.tableWide}`}>
                      <thead>
                        <tr>
                          <th scope="col">項目</th>
                          <th scope="col">最低</th>
                          <th scope="col">推奨</th>
                        </tr>
                      </thead>
                      <tbody>
                        {s.requirements.map((row) => (
                          <tr key={row.item}>
                            <th scope="row">{row.item}</th>
                            <td>{row.minimum}</td>
                            <td>{row.recommended}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </TableScroll>
                )}
                {(s.recommendedRamGb || s.minimumRamGb) && (
                  <p className={styles.ram}>
                    Minecraft に割り当てるメモリ：
                    {s.recommendedRamGb ? <strong>推奨 {s.recommendedRamGb}GB</strong> : null}
                    {s.recommendedRamGb && s.minimumRamGb ? '・' : null}
                    {s.minimumRamGb ? <>最低 {s.minimumRamGb}GB</> : null}
                  </p>
                )}
                <Markdown source={s.ramNote} />
              </div>
            )}
          </DataView>
        </Section>

        <Section id="steps" title="遊べるまでの手順" en="STEPS">
          <DataView
            state={start}
            isEmpty={(s) => !s.steps?.length && !s.serverAddress}
            skeleton={<Skeleton variant="card" count={3} />}
          >
            {(s) => (
              <div className={styles.stack}>
                <ol className={styles.steps}>
                  {[...(s.steps ?? [])]
                    .sort((a, b) => a.order - b.order)
                    .map((step, index) => (
                      <li key={`${step.order}-${step.title}`} className={`${common.card} ${styles.step}`}>
                        <span className={styles.stepNumber} aria-hidden="true">
                          {index + 1}
                        </span>
                        <div className={styles.stepBody}>
                          <h3 className={common.cardTitle}>{step.title}</h3>
                          <Markdown source={step.body} />
                        </div>
                        {step.imageUrl && (
                          <ImageOrPlaceholder src={step.imageUrl} alt={`${step.title}の画面`} className={styles.stepImage} />
                        )}
                      </li>
                    ))}
                </ol>
                <div className={`${common.card} ${styles.server}`}>
                  <p className={common.muted}>サーバーアドレス</p>
                  {s.serverAddress ? (
                    <div className={styles.serverRow}>
                      <code className={styles.address}>{s.serverAddress}</code>
                      <CopyButton text={s.serverAddress} />
                    </div>
                  ) : (
                    <Empty compact />
                  )}
                </div>
              </div>
            )}
          </DataView>
        </Section>

        <Section id="update" title="アップデートのしかた" en="UPDATE">
          <DataView state={start} isEmpty={(s) => !s.updateGuide} skeleton={<Skeleton lines={3} />}>
            {(s) => <Markdown source={s.updateGuide} />}
          </DataView>
        </Section>

        <Section id="faq" title="よくあるトラブル" en="FAQ">
          <DataView state={faqs} isEmpty={(list) => list.length === 0} skeleton={<Skeleton lines={4} />}>
            {(list) => (
              <div className={styles.faqs}>
                {list.map((faq) => (
                  <details key={faq.id} className={styles.faq}>
                    <summary>{faq.question}</summary>
                    <Markdown source={faq.answer} />
                  </details>
                ))}
              </div>
            )}
          </DataView>
          <p className={common.muted}>
            解決しないときは、<Link to="/contact?category=bug">お問い合わせ（バグ・不具合報告）</Link>からお知らせください。
          </p>
        </Section>
      </div>
    </>
  );
}

function Download({ versions }: { versions: ModpackVersion[] }) {
  const latest = pickLatestModpack(versions);
  if (!latest) return <Empty />;
  const older = versions.filter((v) => v.id !== latest.id);

  return (
    <div className={`${common.card} ${styles.download}`}>
      <div className={styles.downloadHead}>
        <div>
          <p className={common.muted}>最新版</p>
          <p className={styles.versionName}>ver. {latest.version}</p>
        </div>
        <a href={latest.downloadUrl} className={`button button--primary ${styles.downloadButton}`} rel="noopener">
          MODパックをダウンロード（ZIP）
        </a>
      </div>
      <dl className={common.facts}>
        <dt>公開日</dt>
        <dd>{formatDate(latest.releasedAt)}</dd>
        <dt>ファイルサイズ</dt>
        <dd>{latest.fileSize || <Empty compact />}</dd>
        <dt>対応バージョン</dt>
        <dd>
          Minecraft Java Edition {latest.minecraftVersion || '—'} / Forge {latest.forgeVersion || '—'}
        </dd>
      </dl>
      {latest.changelog && (
        <div className={styles.changelog}>
          <h3 className={styles.smallTitle}>更新内容</h3>
          <Markdown source={latest.changelog} />
        </div>
      )}
      {older.length > 0 && (
        <details className={styles.older}>
          <summary>過去のバージョン（{older.length}件）</summary>
          <ul className={styles.olderList}>
            {older.map((v) => (
              <li key={v.id}>
                <p>
                  <strong>ver. {v.version}</strong>（{formatDate(v.releasedAt)}）
                </p>
                <Markdown source={v.changelog} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
