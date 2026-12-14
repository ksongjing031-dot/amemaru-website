import { NotFoundContent } from '../components/ui/NotFoundContent';
import { usePageMeta } from '../lib/usePageMeta';

export default function NotFoundPage() {
  usePageMeta('ページが見つかりません');
  return (
    <div className="container" style={{ paddingBlock: 'var(--space-8)' }}>
      <NotFoundContent />
    </div>
  );
}
