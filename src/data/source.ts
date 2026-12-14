/*
 * データの読み込み口。
 * ふだんは Firestore から読む。画面の確認用に `vite --mode mock` で起動したときだけ、
 * 手元のダミーデータ（seed/dummy/data.json）から読む（本番のビルドには含まれない）。
 */

export type DocData = Record<string, unknown> & { id: string };

export interface Filter {
  field: string;
  op: '==' | '<=';
  value: unknown;
}

/** Security Rules で読めないとき（未公開・未解放など） */
export class NotVisibleError extends Error {
  constructor(path: string) {
    super(`読み取りが許可されていません: ${path}`);
    this.name = 'NotVisibleError';
  }
}

export interface DataSource {
  /** 1件読む。存在しなければ null。読めなければ NotVisibleError */
  getDoc(path: string): Promise<DocData | null>;
  /** 条件で絞り込んで読む。読めなければ NotVisibleError */
  query(collectionPath: string, filters: Filter[]): Promise<DocData[]>;
}

let sourcePromise: Promise<DataSource> | undefined;

export function getSource(): Promise<DataSource> {
  if (!sourcePromise) {
    sourcePromise =
      import.meta.env.MODE === 'mock'
        ? import('./mockSource').then((m) => m.createMockSource())
        : import('./firestoreSource').then((m) => m.createFirestoreSource());
  }
  return sourcePromise;
}
