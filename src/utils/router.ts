import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AdminScope, BranchId } from '../data/baelabanData';

export type AppRoute =
  | { view: 'landing' }
  | { view: 'branch'; branchId: BranchId }
  | { view: 'admin'; scope: AdminScope };

export function parsePathname(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '').toLowerCase() || '/';

  if (clean === '/' || clean === '') {
    return { view: 'landing' };
  }
  if (clean === '/clareroad' || clean === '/clare-road') {
    return { view: 'branch', branchId: 'clareroad' };
  }
  if (clean === '/jogeshwari') {
    return { view: 'branch', branchId: 'jogeshwari' };
  }
  if (clean === '/admin') {
    return { view: 'admin', scope: 'global' };
  }
  if (clean === '/clareroad/admin' || clean === '/clare-road/admin') {
    return { view: 'admin', scope: 'clareroad' };
  }
  if (clean === '/jogeshwari/admin') {
    return { view: 'admin', scope: 'jogeshwari' };
  }

  return { view: 'landing' };
}

export function navigateTo(path: string): void {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (window.location.pathname === normalized) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  window.history.pushState({}, '', normalized);
  window.dispatchEvent(new PopStateEvent('popstate'));
  window.scrollTo({ top: 0, behavior: 'auto' });
}

export function useAppRoute(): {
  route: AppRoute;
  pathname: string;
  navigate: (path: string) => void;
} {
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );

  useEffect(() => {
    const onPopState = () => {
      setPathname(window.location.pathname);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((path: string) => {
    navigateTo(path);
  }, []);

  const route = useMemo(() => parsePathname(pathname), [pathname]);

  return {
    route,
    pathname,
    navigate,
  };
}
