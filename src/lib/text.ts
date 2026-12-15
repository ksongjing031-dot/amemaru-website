/** Markdown の記号を除いた、検索と一覧用の短い文 */
export function plainText(markdown = ''): string {
  return markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`~|]/g, '')
    .replace(/^\s*[-+]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function storageOf(kind: 'localStorage' | 'sessionStorage') {
  return {
    get(key: string): string | null {
      try {
        return window[kind].getItem(key);
      } catch {
        return null;
      }
    },
    set(key: string, value: string): void {
      try {
        window[kind].setItem(key, value);
      } catch {
        // 保存できなくても、その場の表示はそのまま使える
      }
    },
    remove(key: string): void {
      try {
        window[kind].removeItem(key);
      } catch {
        // 消せなくても困らない
      }
    },
  };
}

/** 端末に保存する（保存できない環境でもエラーにしない） */
export const safeStorage = storageOf('localStorage');

/** タブを閉じるまでだけ保存する（保存できない環境でもエラーにしない） */
export const safeSession = storageOf('sessionStorage');
