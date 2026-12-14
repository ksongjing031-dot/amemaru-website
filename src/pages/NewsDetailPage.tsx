import { Link } from 'react-router';
import { Empty } from '../components/ui/Empty';
import { StubPage } from './StubPage';

export default function NewsDetailPage() {
  return (
    <StubPage en="NEWS" title="お知らせ">
      <Empty message={<Link to="/news">お知らせの一覧へ戻る</Link>} />
    </StubPage>
  );
}
