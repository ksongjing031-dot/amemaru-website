import styles from './Logo.module.css';

interface LogoProps {
  size?: 'header' | 'hero';
  /** 見出し（h1）として出すか */
  as?: 'span' | 'h1';
  id?: string;
}

/**
 * ロゴ（画像が用意されるまでの文字のロゴ）。
 * 運営のロゴ画像が登録されたら、画像に差し替える。
 */
export function Logo({ size = 'header', as: Tag = 'span', id }: LogoProps) {
  return (
    <Tag id={id} className={`${styles.logo} ${styles[size]}`}>
      <span className={styles.crystal} aria-hidden="true" />
      <span className={styles.text}>
        <span className={styles.main}>AMEMARU</span>{' '}
        <span className={styles.sub}>LOST CONNECTION</span>
      </span>
    </Tag>
  );
}
