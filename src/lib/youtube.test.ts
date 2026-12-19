import { describe, expect, it } from 'vitest';
import { youTubeEmbedUrl, youTubeIdFrom, youTubeThumbnailUrl, youTubeWatchUrl } from './youtube';

const ID = 'dQw4w9WgXcQ';

describe('youTubeIdFrom', () => {
  it.each([
    `https://www.youtube.com/watch?v=${ID}`,
    `https://www.youtube.com/watch?v=${ID}&t=42s&list=PL123`,
    `https://youtube.com/watch?feature=share&v=${ID}`,
    `https://m.youtube.com/watch?v=${ID}`,
    `https://youtu.be/${ID}`,
    `https://youtu.be/${ID}?si=abcdef`,
    `https://www.youtube.com/shorts/${ID}`,
    `https://www.youtube.com/embed/${ID}`,
    `https://www.youtube.com/live/${ID}?feature=share`,
    `https://www.youtube-nocookie.com/embed/${ID}`,
    `  https://youtu.be/${ID}  `,
  ])('%s から ID を取り出す', (url) => {
    expect(youTubeIdFrom(url)).toBe(ID);
  });

  it.each([
    '',
    'youtube.com/watch?v=dQw4w9WgXcQ',
    'https://example.com/watch?v=dQw4w9WgXcQ',
    'https://www.youtube.com.example.com/watch?v=dQw4w9WgXcQ',
    'https://www.youtube.com/channel/UCabcdefghijklmnop',
    'https://www.youtube.com/watch?v=short',
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ"><script>',
    'https://www.youtube.com/playlist?list=PL123',
    'javascript:alert(1)',
    'https://example.com/trailer.mp4',
  ])('%s は動画の URL ではない', (url) => {
    expect(youTubeIdFrom(url)).toBeNull();
  });
});

describe('URL を作る', () => {
  it('埋め込みは youtube-nocookie.com で、押したらすぐ再生する', () => {
    expect(youTubeEmbedUrl(ID)).toBe(`https://www.youtube-nocookie.com/embed/${ID}?autoplay=1&rel=0&playsinline=1`);
  });

  it('サムネイルと、YouTube で見る URL', () => {
    expect(youTubeThumbnailUrl(ID)).toBe(`https://i.ytimg.com/vi/${ID}/hqdefault.jpg`);
    expect(youTubeWatchUrl(ID)).toBe(`https://www.youtube.com/watch?v=${ID}`);
  });
});
