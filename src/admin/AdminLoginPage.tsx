import { Empty } from '../components/ui/Empty';
import { usePageMeta } from '../lib/usePageMeta';

/** 管理者ログイン（フェーズ4で Google ログインを作る） */
export default function AdminLoginPage() {
  usePageMeta('管理者ログイン');
  return <Empty title="管理者ログイン" message="ログインの機能は準備中です。" />;
}
