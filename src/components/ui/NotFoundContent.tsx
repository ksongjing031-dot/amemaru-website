import { Link } from 'react-router';
import { Empty } from './Empty';

/** 404 の中身（404ページと、ルーティングのエラー表示で使う） */
export function NotFoundContent() {
  return (
    <Empty
      title="ページが見つかりません"
      message={
        <>
          URLが間違っているか、ページが移動した可能性があります。
          <br />
          <Link to="/">ホームへ戻る</Link>
        </>
      }
    />
  );
}
