import { useMemo } from 'react';
import { ROUTE_PATHS } from '@/constants/routes';

/**
 * Basename for React Router: '/' at app root or user site, '/repo-name/' when under a subpath (e.g. GitHub Pages project site).
 */
export function useBasename(): string {
  const detected = useMemo(() => {
    const pathname = window.location.pathname.replace(/^\/|\/$/g, '');
    const first = pathname.split('/')[0];
    return !first || ROUTE_PATHS.includes(first as (typeof ROUTE_PATHS)[number])
      ? '/'
      : `/${first}/`;
  }, []);

  return import.meta.env.DEV ? '/' : detected;
}
