import { JOB_ROLES, type Job } from '../../data/types';
import common from '../ui/common.module.css';
import styles from './JobParts.module.css';

/** 職業のアイコン（画像が登録されるまでは、英字の頭文字の紋章） */
export function JobIcon({ job, size = 56 }: { job: Pick<Job, 'iconUrl' | 'nameEn' | 'nameJa'>; size?: number }) {
  if (job.iconUrl) {
    return <img src={job.iconUrl} alt="" width={size} height={size} className={styles.icon} loading="lazy" />;
  }
  const letter = (job.nameEn || job.nameJa).replace(/^【ダミー】/, '').slice(0, 1).toUpperCase();
  return (
    <span className={styles.sigil} style={{ width: size, height: size }} aria-hidden="true">
      <span>{letter}</span>
    </span>
  );
}

/** ロールの表示（運営が選んだロール＋MODの短い表記） */
export function RoleBadges({ job }: { job: Pick<Job, 'roles' | 'roleLabel'> }) {
  const roles = (job.roles ?? []).map((id) => JOB_ROLES.find((r) => r.id === id)?.label).filter(Boolean);
  if (roles.length === 0 && !job.roleLabel) return null;
  return (
    <span className={styles.roles}>
      {roles.map((label) => (
        <span key={label} className={`${common.badge} ${common.badgeGold}`}>
          {label}
        </span>
      ))}
      {job.roleLabel && <span className={common.badge}>{job.roleLabel}</span>}
    </span>
  );
}
