import styles from './Placeholder.module.css';

interface PlaceholderProps {
  /** 中央に出す短い文字（例：1F、K） */
  label?: string;
  /** 縦横比 */
  ratio?: '16/9' | '1/1' | '4/3';
  className?: string;
}

/** 画像が登録されるまでの仮の絵（古代の紋様の枠） */
export function Placeholder({ label, ratio = '16/9', className }: PlaceholderProps) {
  return (
    <div className={`${styles.placeholder} ${className ?? ''}`} style={{ aspectRatio: ratio }} aria-hidden="true">
      <svg className={styles.pattern} viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
        <g fill="none" stroke="currentColor" strokeWidth="0.6">
          <rect x="30" y="30" width="40" height="40" transform="rotate(45 50 50)" />
          <rect x="38" y="38" width="24" height="24" />
          <circle cx="50" cy="50" r="30" />
        </g>
      </svg>
      {label && <span className={styles.label}>{label}</span>}
    </div>
  );
}

/** 画像があれば画像、なければ仮の絵 */
export function ImageOrPlaceholder({
  src,
  alt,
  label,
  ratio = '16/9',
  className,
}: PlaceholderProps & { src?: string; alt: string }) {
  if (!src) return <Placeholder label={label} ratio={ratio} className={className} />;
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      className={`${styles.image} ${className ?? ''}`}
      style={{ aspectRatio: ratio }}
    />
  );
}
