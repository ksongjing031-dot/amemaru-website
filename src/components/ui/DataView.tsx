import type { ReactNode } from 'react';
import type { DataState } from '../../data/useData';
import { Empty } from './Empty';
import { ErrorState } from './ErrorState';
import { Skeleton } from './Skeleton';

interface DataViewProps<T> {
  state: DataState<T> & { reload: () => void };
  /** 読み込めたときの表示（データが null のときは呼ばれない） */
  children: (data: NonNullable<T>) => ReactNode;
  /** データがない（空）とみなす条件 */
  isEmpty?: (data: NonNullable<T>) => boolean;
  /** 空のときの表示（初期値：準備中） */
  empty?: ReactNode;
  /** 読み込み中の形 */
  skeleton?: ReactNode;
}

/** 読み込み中・エラー・準備中・中身の表示を切り替える */
export function DataView<T>({ state, children, isEmpty, empty, skeleton }: DataViewProps<T>) {
  switch (state.status) {
    case 'loading':
      return <>{skeleton === undefined ? <Skeleton /> : skeleton}</>;
    case 'unconfigured':
      return <>{empty === undefined ? <Empty /> : empty}</>;
    case 'error':
      return <ErrorState onRetry={state.reload} />;
    case 'success': {
      const data = state.data;
      if (data === null || data === undefined || isEmpty?.(data as NonNullable<T>)) {
        return <>{empty === undefined ? <Empty /> : empty}</>;
      }
      return <>{children(data as NonNullable<T>)}</>;
    }
  }
}
