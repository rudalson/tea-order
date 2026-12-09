import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

export default function SiteHeader({ children }: { children?: ReactNode }) {
  return (
    <header className="site-header">
      <Link to="/" className="wordmark" aria-label="Tea Order 홈">
        <span className="brand-mark" aria-hidden="true" />
        Tea Order
      </Link>
      {children}
    </header>
  );
}
