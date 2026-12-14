import { Link } from 'react-router';
import { Empty } from '../components/ui/Empty';
import { StubPage } from './StubPage';

export default function SystemDetailPage() {
  return (
    <StubPage en="SYSTEM" title="システム">
      <Empty message={<Link to="/system">システムの一覧へ戻る</Link>} />
    </StubPage>
  );
}
