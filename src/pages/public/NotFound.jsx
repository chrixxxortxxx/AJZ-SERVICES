import { Link } from 'react-router-dom';
import Seo from '../../components/common/Seo';

export default function NotFound() {
  return (
    <section className="container" style={{ padding: '120px 32px' }}>
      <Seo title="Page not found" noindex />
      <div className="label">404</div>
      <h1 className="h1">This page doesn't exist.</h1>
      <p className="lead" style={{ marginBottom: 28 }}>The link may be old or mistyped.</p>
      <div className="row">
        <Link className="btn" to="/">Go to the home page</Link>
        <Link className="btn btn-ghost" to="/products">Browse products</Link>
      </div>
    </section>
  );
}
