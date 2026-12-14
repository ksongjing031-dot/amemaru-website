import { Link } from 'react-router';
import { JobIcon, RoleBadges } from '../components/jobs/JobParts';
import common from '../components/ui/common.module.css';
import { DataView } from '../components/ui/DataView';
import { Empty } from '../components/ui/Empty';
import { PageHeader } from '../components/ui/PageHeader';
import { Section } from '../components/ui/Section';
import { Skeleton } from '../components/ui/Skeleton';
import { Toc } from '../components/ui/Toc';
import { getJobs } from '../data/api';
import type { Job } from '../data/types';
import { useData } from '../data/useData';
import { usePageMeta } from '../lib/usePageMeta';
import pageStyles from './page.module.css';
import styles from './JobListPage.module.css';

export default function JobListPage() {
  usePageMeta('職業', 'AMEMARU: LOST CONNECTION の戦闘職と生産職。');
  const jobs = useData('jobs', getJobs);

  return (
    <>
      <PageHeader en="JOB" title="職業" />
      <div className={`container ${pageStyles.body}`}>
        <Toc
          items={[
            { id: 'combat', label: '戦闘職' },
            { id: 'craft', label: '生産職' },
          ]}
        />
        <Section id="combat" title="戦闘職" en="COMBAT">
          <DataView state={jobs} skeleton={<Skeleton variant="card" count={6} />}>
            {(list) => <JobGrid jobs={list.filter((j) => j.type === 'combat' && !j.baseJob)} />}
          </DataView>
        </Section>
        <Section id="craft" title="生産職" en="CRAFT">
          <DataView state={jobs} skeleton={<Skeleton variant="card" count={3} />}>
            {(list) => <JobGrid jobs={list.filter((j) => j.type === 'craft' && !j.baseJob)} />}
          </DataView>
        </Section>
      </div>
    </>
  );
}

function JobGrid({ jobs }: { jobs: Job[] }) {
  if (jobs.length === 0) return <Empty />;
  return (
    <ul className={`${common.grid} ${styles.list}`}>
      {jobs.map((job) => (
        <li key={job.id}>
          <Link to={`/jobs/${job.id}`} className={`${common.card} ${styles.card}`}>
            <div className={styles.head}>
              <JobIcon job={job} />
              <div>
                <h3 className={common.cardTitle}>{job.nameJa}</h3>
                {job.nameEn && <p className={styles.en}>{job.nameEn}</p>}
              </div>
            </div>
            <RoleBadges job={job} />
            {job.summary ? <p className={common.muted}>{job.summary}</p> : <p className={common.muted}>準備中</p>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
