import { useCallback, useEffect, useState } from 'react';
import { isFirebaseConfigured } from '../lib/config';

export type DataState<T> =
  | { status: 'loading' }
  | { status: 'unconfigured' }
  | { status: 'error'; error: unknown }
  | { status: 'success'; data: T };

interface CacheEntry {
  promise: Promise<unknown>;
  at: number;
}

/** 同じデータを何度も読まないための入れ物（ページを移っても5分は使い回す） */
const cache = new Map<string, CacheEntry>();
const CACHE_MS = 5 * 60 * 1000;

function load<T>(key: string, fetcher: () => Promise<T>, force: boolean): Promise<T> {
  const entry = cache.get(key);
  if (!force && entry && Date.now() - entry.at < CACHE_MS) return entry.promise as Promise<T>;
  const promise = fetcher();
  cache.set(key, { promise, at: Date.now() });
  // 失敗したものは残さない（次に開いたときに読み直す）
  promise.catch(() => cache.delete(key));
  return promise;
}

const canLoad = isFirebaseConfigured || import.meta.env.MODE === 'mock';

/**
 * データを読み込み、読み込み中・エラー・成功の状態を返す。
 * @param key 読み込むデータを表す名前（同じ名前のデータは使い回す）
 */
export function useData<T>(key: string, fetcher: () => Promise<T>): DataState<T> & { reload: () => void } {
  const [state, setState] = useState<DataState<T>>(canLoad ? { status: 'loading' } : { status: 'unconfigured' });
  const [version, setVersion] = useState(0);
  const [lastKey, setLastKey] = useState(key);

  // 別のデータに切り替わったら、読み込み中に戻す
  if (lastKey !== key) {
    setLastKey(key);
    setState(canLoad ? { status: 'loading' } : { status: 'unconfigured' });
  }

  useEffect(() => {
    if (!canLoad) return;
    let active = true;
    load(key, fetcher, version > 0).then(
      (data) => active && setState({ status: 'success', data }),
      (error: unknown) => {
        if (!active) return;
        console.error(`[useData] ${key} の読み込みに失敗しました`, error);
        setState({ status: 'error', error });
      },
    );
    return () => {
      active = false;
    };
    // fetcher は毎回作り直されるので、key と version だけで読み直しを決める
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version]);

  const reload = useCallback(() => {
    setState({ status: 'loading' });
    setVersion((v) => v + 1);
  }, []);

  return { ...state, reload };
}
