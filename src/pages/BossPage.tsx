import { Link } from 'react-router';
import { Empty } from '../components/ui/Empty';
import { StubPage } from './StubPage';

export default function BossPage() {
  return (
    <StubPage en="GUIDE" title="ボスの攻略情報">
      <Empty message={<Link to="/guide">階層の一覧へ戻る</Link>} />
    </StubPage>
  );
}
