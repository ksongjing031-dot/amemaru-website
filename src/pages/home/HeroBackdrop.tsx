import styles from './HeroBackdrop.module.css';

/*
 * HOME のメインビジュアルの背景（キービジュアルが用意されるまでの仮の絵）。
 * 世界の中心にそびえる塔と、その足もとで光る結晶を、ブロックの形で描く。
 */

// 星（x, y, 大きさ, 明るさ）。乱数を使わず固定にして、毎回同じ絵にする
const STARS: Array<[number, number, number, number]> = [
  [80, 60, 3, 0.7], [170, 140, 2, 0.5], [260, 40, 2, 0.6], [330, 110, 3, 0.4], [420, 70, 2, 0.8],
  [500, 150, 2, 0.4], [720, 60, 3, 0.6], [790, 140, 2, 0.5], [880, 50, 2, 0.7], [960, 120, 3, 0.5],
  [1040, 70, 2, 0.6], [1120, 150, 2, 0.4], [140, 220, 2, 0.3], [380, 210, 2, 0.4], [820, 230, 2, 0.3],
  [1080, 220, 2, 0.4], [620, 20, 2, 0.5], [40, 160, 2, 0.4], [1160, 40, 3, 0.6], [300, 260, 2, 0.3],
];

export function HeroBackdrop() {
  return (
    <svg
      className={styles.backdrop}
      viewBox="0 0 1200 600"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="hero-beam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--hero-beam)' }} stopOpacity="0" />
          <stop offset="0.6" style={{ stopColor: 'var(--hero-beam)' }} stopOpacity="0.18" />
          <stop offset="1" style={{ stopColor: 'var(--hero-beam)' }} stopOpacity="0.05" />
        </linearGradient>
        <linearGradient id="hero-tower" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" style={{ stopColor: 'var(--hero-tower-dark)' }} />
          <stop offset="0.5" style={{ stopColor: 'var(--hero-tower-light)' }} />
          <stop offset="1" style={{ stopColor: 'var(--hero-tower-dark)' }} />
        </linearGradient>
        <radialGradient id="hero-crystal-glow">
          <stop offset="0" style={{ stopColor: 'var(--hero-crystal)' }} stopOpacity="0.55" />
          <stop offset="1" style={{ stopColor: 'var(--hero-haze)' }} stopOpacity="0" />
        </radialGradient>
      </defs>

      <g className={styles.stars} style={{ fill: 'var(--hero-star)' }}>
        {STARS.map(([x, y, size, opacity], i) => (
          <rect key={i} x={x} y={y} width={size} height={size} opacity={opacity} />
        ))}
      </g>

      {/* 塔の頂から伸びる光 */}
      <rect x="578" y="0" width="44" height="420" fill="url(#hero-beam)" />

      {/* 遠くの山と遺跡 */}
      <path
        d="M0 470 L0 420 L60 420 L60 400 L140 400 L140 380 L220 380 L220 410 L300 410 L300 390 L360 390 L360 420 L440 420 L440 400 L480 400 L480 430 L720 430 L720 405 L780 405 L780 385 L860 385 L860 410 L920 410 L920 395 L1000 395 L1000 415 L1080 415 L1080 400 L1200 400 L1200 470 Z"
        style={{ fill: 'var(--hero-far)' }}
      />

      {/* 塔（段になったブロック） */}
      <g fill="url(#hero-tower)" style={{ stroke: 'var(--hero-tower-edge)' }} strokeWidth="1">
        <rect x="530" y="330" width="140" height="160" />
        <rect x="545" y="240" width="110" height="90" />
        <rect x="558" y="160" width="84" height="80" />
        <rect x="570" y="95" width="60" height="65" />
        <rect x="582" y="45" width="36" height="50" />
        <rect x="592" y="18" width="16" height="27" />
      </g>
      <g style={{ fill: 'var(--hero-window)' }} className={styles.windows}>
        <rect x="596" y="60" width="8" height="10" opacity="0.7" />
        <rect x="594" y="115" width="12" height="12" opacity="0.5" />
        <rect x="580" y="190" width="10" height="12" opacity="0.35" />
        <rect x="610" y="190" width="10" height="12" opacity="0.5" />
        <rect x="570" y="270" width="12" height="14" opacity="0.3" />
        <rect x="618" y="270" width="12" height="14" opacity="0.45" />
        <rect x="590" y="370" width="20" height="30" opacity="0.4" />
      </g>

      {/* 街の結晶 */}
      <circle cx="330" cy="470" r="90" fill="url(#hero-crystal-glow)" className={styles.glow} />
      <path d="M330 400 L352 446 L330 500 L308 446 Z" style={{ fill: 'var(--hero-crystal)' }} opacity="0.9" />
      <path d="M330 400 L352 446 L330 452 Z" style={{ fill: 'var(--hero-crystal-light)' }} opacity="0.8" />

      {/* 手前の地面と城壁 */}
      <path
        d="M0 600 L0 500 L80 500 L80 480 L100 480 L100 500 L180 500 L180 480 L200 480 L200 500 L420 500 L420 488 L470 488 L470 510 L730 510 L730 490 L800 490 L800 505 L1000 505 L1000 485 L1020 485 L1020 505 L1100 505 L1100 485 L1120 485 L1120 505 L1200 505 L1200 600 Z"
        style={{ fill: 'var(--hero-ground)' }}
      />
    </svg>
  );
}
