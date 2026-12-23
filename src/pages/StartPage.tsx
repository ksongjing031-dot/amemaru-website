import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router';
import common from '../components/ui/common.module.css';
import { CopyButton } from '../components/ui/CopyButton';
import { DataView } from '../components/ui/DataView';
import { Empty } from '../components/ui/Empty';
import { Markdown } from '../components/ui/Markdown';
import { PageHeader } from '../components/ui/PageHeader';
import { Section } from '../components/ui/Section';
import { Skeleton } from '../components/ui/Skeleton';
import { TableScroll } from '../components/ui/TableScroll';
import { Toc } from '../components/ui/Toc';
import { getFaqs, getModVersions, getModpackVersions, getSiteContent, jarFileName, pickLatest } from '../data/api';
import type { ModVersion, ModpackVersion, StartStep } from '../data/types';
import { useData } from '../data/useData';
import { formatDate } from '../lib/date';
import { usePageMeta } from '../lib/usePageMeta';
import pageStyles from './page.module.css';
import styles from './StartPage.module.css';

const TOC = [
  { id: 'download', label: 'ダウンロード' },
  { id: 'requirements', label: '必要なもの・推奨スペック' },
  { id: 'steps', label: '遊べるまでの手順' },
  { id: 'update', label: 'アップデートのしかた' },
  { id: 'faq', label: 'よくあるトラブル' },
];

export default function StartPage() {
  usePageMeta('はじめかた', 'AMEMARU: LOST CONNECTION を遊べるようになるまでの手順と、MODパック・amemaru（MOD本体）のダウンロード。');
  const modpacks = useData('modpackVersions', getModpackVersions);
  const mods = useData('modVersions', getModVersions);
  const start = useData('siteContent/start', () => getSiteContent('start'));
  const faqs = useData('faqs', getFaqs);
  const latestMod = mods.status === 'success' ? pickLatest(mods.data) : null;

  return (
    <>
      <PageHeader en="START" title="はじめかた" lead="このページを上から順に進めると、サーバーに入れるようになります。" />
      <div className={`container ${pageStyles.body}`}>
        <Section id="download" title="ダウンロード" en="DOWNLOAD">
          <div className={styles.downloads}>
            <DataView
              state={modpacks}
              isEmpty={(list) => list.length === 0}
              empty={<Empty message="ダウンロードは準備中です。公開までお待ちください。" />}
              skeleton={<Skeleton lines={4} />}
            >
              {(list) => <ModpackDownload versions={list} latestMod={latestMod} />}
            </DataView>
            {/* MOD本体がまだ登録されていないときは、MODパックだけを出す */}
            <DataView state={mods} isEmpty={(list) => list.length === 0} empty={null} skeleton={<Skeleton lines={4} />}>
              {(list) => <ModDownload versions={list} />}
            </DataView>
          </div>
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
                <StepList steps={s.steps ?? []} />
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
          <div className={styles.stack}>
            <DataView state={mods} isEmpty={(list) => list.length === 0} empty={null} skeleton={<Skeleton lines={2} />}>
              {(list) => <UpdateDownload versions={list} />}
            </DataView>
            <DataView
              state={start}
              isEmpty={(s) => !s.updateSteps?.length && !s.updateGuide}
              skeleton={<Skeleton variant="card" count={2} />}
            >
              {(s) => (
                <>
                  {s.updateSteps && s.updateSteps.length > 0 && <StepList steps={s.updateSteps} />}
                  {s.updateGuide &&
                    (s.updateSteps && s.updateSteps.length > 0 ? (
                      <div className={`${common.card} ${styles.notes}`}>
                        <h3 className={styles.smallTitle}>補足</h3>
                        <Markdown source={s.updateGuide} />
                      </div>
                    ) : (
                      <Markdown source={s.updateGuide} />
                    ))}
                </>
              )}
            </DataView>
          </div>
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

/** 手順の一覧（遊べるまでの手順・アップデートの手順で共通） */
function StepList({ steps }: { steps: StartStep[] }) {
  return (
    <ol className={styles.steps}>
      {[...steps]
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
            {step.imageUrl && <StepShot src={step.imageUrl} alt={`${step.title}の画面`} />}
          </li>
        ))}
    </ol>
  );
}

/** 手順の画像。画面の写しは切り取らずにそのままの縦横で出し、押すと大きく開く */
function StepShot({ src, alt }: { src: string; alt: string }) {
  return (
    <a href={src} target="_blank" rel="noopener" className={styles.shotLink} aria-label={`${alt}（画像を大きく開く）`}>
      <img src={src} alt={alt} loading="lazy" decoding="async" className={styles.shot} />
    </a>
  );
}

interface DownloadCardProps {
  /** 例：はじめて遊ぶ人 */
  audience: string;
  /** 例：MODパック（ZIP） */
  kind: string;
  version: string;
  href: string;
  button: string;
  facts: Array<[string, ReactNode]>;
  note?: ReactNode;
  changelog: string;
  older: Array<{ id: string; version: string; releasedAt: Date; changelog: string }>;
}

function DownloadCard({ audience, kind, version, href, button, facts, note, changelog, older }: DownloadCardProps) {
  return (
    <div className={`${common.card} ${styles.download}`}>
      <div>
        <p className={styles.audience}>{audience}</p>
        <h3 className={styles.kind}>{kind}</h3>
        <p className={styles.versionName}>ver. {version}</p>
      </div>
      <a href={href} className={`button button--primary ${styles.downloadButton} ${styles.cardButton}`} rel="noopener">
        {button}
      </a>
      <dl className={common.facts}>
        {facts.map(([term, value]) => (
          <Fragment key={term}>
            <dt>{term}</dt>
            <dd>{value}</dd>
          </Fragment>
        ))}
      </dl>
      {note && <div className={styles.notice}>{note}</div>}
      {changelog && (
        <div className={styles.changelog}>
          <h4 className={styles.smallTitle}>更新内容</h4>
          <Markdown source={changelog} />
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

/** はじめて遊ぶ人：MODパックの ZIP */
function ModpackDownload({ versions, latestMod }: { versions: ModpackVersion[]; latestMod: ModVersion | null }) {
  const latest = pickLatest(versions);
  if (!latest) return <Empty />;
  // MODパックを作ったあとに amemaru だけ新しくなったときは、取り込んだあとに入れ替えてもらう
  const needsNewerMod = latestMod !== null && latestMod.releasedAt.getTime() > latest.releasedAt.getTime();
  return (
    <DownloadCard
      audience="はじめて遊ぶ人"
      kind="MODパック（ZIP）"
      version={latest.version}
      href={latest.downloadUrl}
      button="MODパックをダウンロード（ZIP）"
      facts={[
        ['公開日', formatDate(latest.releasedAt)],
        ['ファイルサイズ', latest.fileSize || <Empty compact />],
        ['対応バージョン', `Minecraft Java Edition ${latest.minecraftVersion || '—'} / Forge ${latest.forgeVersion || '—'}`],
      ]}
      note={
        needsNewerMod ? (
          <p>
            このMODパックのあとに、新しい amemaru（ver. {latestMod.version}）が出ています。CurseForge に取り込んだあと、
            <a href="#update">アップデートのしかた</a>の手順で amemaru を入れ替えてください。
          </p>
        ) : undefined
      }
      changelog={latest.changelog}
      older={versions.filter((v) => v.id !== latest.id)}
    />
  );
}

/** アップデートする人：MOD本体（amemaru）の jar */
function ModDownload({ versions }: { versions: ModVersion[] }) {
  const latest = pickLatest(versions);
  if (!latest) return null;
  const fileName = jarFileName(latest.downloadUrl);
  return (
    <DownloadCard
      audience="アップデートする人（2回目から）"
      kind="amemaru（MOD本体・jar）"
      version={latest.version}
      href={latest.downloadUrl}
      button="amemaru をダウンロード（jar）"
      facts={[
        ['公開日', formatDate(latest.releasedAt)],
        ...(fileName ? ([['ファイル名', <code key="file">{fileName}</code>]] as Array<[string, ReactNode]>) : []),
        ['ファイルサイズ', latest.fileSize || <Empty compact />],
      ]}
      note={
        <p>
          mods フォルダの中の古い amemaru と入れ替えます。やり方は<a href="#update">アップデートのしかた</a>を見てください。
        </p>
      }
      changelog={latest.changelog}
      older={versions.filter((v) => v.id !== latest.id)}
    />
  );
}

/** アップデートのしかたの先頭：最新の amemaru のダウンロード */
function UpdateDownload({ versions }: { versions: ModVersion[] }) {
  const latest = pickLatest(versions);
  if (!latest) return null;
  const fileName = jarFileName(latest.downloadUrl);
  return (
    <div className={`${common.card} ${styles.updateDownload}`}>
      <div>
        <p className={common.muted}>最新の amemaru（MOD本体）</p>
        <p className={styles.updateVersion}>
          ver. {latest.version}
          <span className={common.muted}>（{formatDate(latest.releasedAt)}）</span>
        </p>
        {fileName && (
          <p className={common.muted}>
            ファイル名：<code>{fileName}</code>
          </p>
        )}
      </div>
      <a href={latest.downloadUrl} className={`button button--primary ${styles.downloadButton}`} rel="noopener">
        amemaru をダウンロード（jar）
      </a>
    </div>
  );
}
