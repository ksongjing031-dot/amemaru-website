/*
 * YouTube の動画（トレーラー）を載せるための小さな関数。
 * 動画の URL から ID を取り出し、埋め込み・サムネイル・YouTube で見るための URL を作る。
 */

/** 動画の ID は、英数字と - _ の11文字 */
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com']);

/** パスで ID を書く形（/shorts/ID・/embed/ID・/live/ID） */
const PATH_KINDS = new Set(['shorts', 'embed', 'live']);

/**
 * YouTube の動画の URL から、動画の ID を取り出す。動画の URL でなければ null。
 *   https://www.youtube.com/watch?v=ID（ほかのパラメーターがあってもよい）
 *   https://youtu.be/ID
 *   https://www.youtube.com/shorts/ID ・ /embed/ID ・ /live/ID
 */
export function youTubeIdFrom(input: string): string | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  const host = url.hostname.toLowerCase();
  let id: string | null = null;
  if (host === 'youtu.be') {
    id = url.pathname.split('/')[1] ?? null;
  } else if (YOUTUBE_HOSTS.has(host)) {
    if (url.pathname === '/watch') {
      id = url.searchParams.get('v');
    } else {
      const [, kind, value] = url.pathname.split('/');
      if (PATH_KINDS.has(kind)) id = value ?? null;
    }
  }
  return id && VIDEO_ID.test(id) ? id : null;
}

/**
 * 埋め込みの URL。再生ボタンを押してから読み込むので、すぐ再生する。
 * youtube-nocookie.com は、再生するまで YouTube の cookie を置かない。
 */
export function youTubeEmbedUrl(id: string): string {
  const params = new URLSearchParams({ autoplay: '1', rel: '0', playsinline: '1' });
  return `https://www.youtube-nocookie.com/embed/${id}?${params.toString()}`;
}

/** サムネイル（480×360。どの動画にもある大きさ） */
export function youTubeThumbnailUrl(id: string): string {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

/** YouTube で見るための URL */
export function youTubeWatchUrl(id: string): string {
  return `https://www.youtube.com/watch?v=${id}`;
}
