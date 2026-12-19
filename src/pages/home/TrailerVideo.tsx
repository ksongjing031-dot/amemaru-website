import { useState } from 'react';
import { youTubeEmbedUrl, youTubeThumbnailUrl, youTubeWatchUrl } from '../../lib/youtube';
import styles from './TrailerVideo.module.css';

/**
 * トレーラー動画（YouTube）。
 * 最初はサムネイルと再生ボタンだけを出し、押したときに YouTube のプレイヤーを読み込む
 * （ページが重くならず、押すまで YouTube の cookie も置かれない）。
 */
export function TrailerVideo({ videoId }: { videoId: string }) {
  const [playing, setPlaying] = useState(false);
  const [thumbnailFailed, setThumbnailFailed] = useState(false);

  return (
    <div className={styles.wrap}>
      <div className={styles.frame}>
        {playing ? (
          <iframe
            className={styles.player}
            src={youTubeEmbedUrl(videoId)}
            title="AMEMARU: LOST CONNECTION のトレーラー（YouTube）"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <button type="button" className={styles.poster} onClick={() => setPlaying(true)} aria-label="トレーラーを再生する（YouTube）">
            {!thumbnailFailed && (
              <img
                src={youTubeThumbnailUrl(videoId)}
                alt=""
                className={styles.thumbnail}
                loading="lazy"
                decoding="async"
                onError={() => setThumbnailFailed(true)}
              />
            )}
            <span className={styles.play} aria-hidden="true" />
          </button>
        )}
      </div>
      <p className={styles.note}>
        <span>再生すると、YouTube から動画を読み込みます。</span>
        <a href={youTubeWatchUrl(videoId)} target="_blank" rel="noopener noreferrer">
          YouTube で見る
        </a>
      </p>
    </div>
  );
}
