import { useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { StorefrontPage } from './pages/StorefrontPage';
import { AdminPage } from './pages/AdminPage';

function isAdminPath(pathname: string): boolean {
  return pathname.toLowerCase().startsWith('/admin');
}

export default function App() {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname);

  useEffect(() => {
    const onPopState = () => {
      setPathname(window.location.pathname);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = (to: string) => {
    if (window.location.pathname === to) return;
    window.history.pushState({}, '', to);
    setPathname(to);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <MotionConfig reducedMotion="user">
      {isAdminPath(pathname) ? (
        <AdminPage onNavigateStorefront={() => navigate('/')} />
      ) : (
        <StorefrontPage onNavigateAdmin={() => navigate('/admin')} />
      )}
    </MotionConfig>
  );
}
