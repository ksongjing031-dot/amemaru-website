import { useEffect } from 'react';
import { SITE_NAME } from './config';

const DEFAULT_DESCRIPTION =
  'Minecraft MMORPG「AMEMARU: LOST CONNECTION」の公式サイト。はじめかた、お知らせ、職業、攻略情報を掲載しています。';

/**
 * ページごとの <title> と meta description を設定する。
 * @param title ページ名（空ならサイト名だけ）
 * @param description 説明文（空なら共通の説明文）
 */
export function usePageMeta(title?: string, description?: string): void {
  useEffect(() => {
    document.title = title ? `${title} | ${SITE_NAME}` : `${SITE_NAME} 公式サイト`;
    let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'description';
      document.head.append(meta);
    }
    meta.content = description || DEFAULT_DESCRIPTION;
  }, [title, description]);
}
