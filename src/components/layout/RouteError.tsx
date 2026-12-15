import { isRouteErrorResponse, useRouteError } from 'react-router';
import { ErrorState } from '../ui/ErrorState';
import { NotFoundContent } from '../ui/NotFoundContent';
import { Footer } from './Footer';
import { Header } from './Header';
import layoutStyles from './Layout.module.css';

/**
 * ページの読み込み中に起きたエラーの表示。
 * 新しい版の公開直後に古い画面から移動したときも、ここに来る（再読み込みで直る）。
 */
export function RouteError() {
  const error = useRouteError();
  const notFound = isRouteErrorResponse(error) && error.status === 404;

  return (
    <div className={layoutStyles.shell}>
      <Header />
      <main id="main" className={layoutStyles.main}>
        <div className="container" style={{ paddingBlock: 'var(--space-7)' }}>
          {notFound ? (
            <NotFoundContent />
          ) : (
            <ErrorState
              title="ページを表示できませんでした"
              message="通信が不安定か、サイトが更新された直後の可能性があります。再読み込みしてください。"
            />
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
