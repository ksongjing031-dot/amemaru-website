import { Link } from 'react-router';
import { Empty } from '../components/ui/Empty';
import { StubPage } from './StubPage';

export default function JobDetailPage() {
  return (
    <StubPage en="JOB" title="職業">
      <Empty message={<Link to="/jobs">職業の一覧へ戻る</Link>} />
    </StubPage>
  );
}
