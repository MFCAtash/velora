import { Link } from 'react-router-dom';

export function NotFound() {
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
