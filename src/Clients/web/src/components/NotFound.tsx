import { Link } from '../i18n/LocalizedLink';
import { useStaticSeoHead } from '../ssr/useStaticSeoHead';

export function NotFound() {
  useStaticSeoHead();
  return (
    <main className="state-box shell" role="alert">
      <h1>404</h1>
      <p>This page could not be found.</p>
      <Link className="button" to="/">
        Back to home
      </Link>
    </main>
  );
}
