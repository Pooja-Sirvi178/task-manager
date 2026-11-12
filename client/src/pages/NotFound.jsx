// client/src/pages/NotFound.jsx
import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="center">
      <div style={{ fontSize: '3.5rem' }}>🧭</div>
      <h2>Page not found</h2>
      <p className="muted" style={{ margin: '0.4rem 0 1.2rem' }}>The page you are looking for does not exist.</p>
      <Link to="/" className="btn btn-primary">Go to projects</Link>
    </div>
  );
}