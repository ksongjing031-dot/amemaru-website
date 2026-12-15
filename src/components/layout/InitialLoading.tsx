import { Skeleton } from '../ui/Skeleton';
import { Header } from './Header';

/** 最初にページのファイルを読み込んでいる間の表示 */
export function InitialLoading() {
  return (
    <>
      <Header />
      <div className="container" style={{ paddingBlock: 'var(--space-7)' }}>
        <Skeleton lines={4} />
      </div>
    </>
  );
}
