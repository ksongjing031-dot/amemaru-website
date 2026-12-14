import { Empty } from '../components/ui/Empty';
import { usePageMeta } from '../lib/usePageMeta';

/** 管理画面のトップ（フェーズ4で各コンテンツの管理を作る） */
export default function AdminHomePage() {
  usePageMeta('管理画面');
  return <Empty title="管理画面" message="管理の機能は準備中です。" />;
}
