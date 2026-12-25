// Minimal hash router: works on any static host (Vercel included) without rewrite rules,
// keeps the back button and lets every page be linked to directly.
import { useEffect, useState } from 'react';

export interface Route {
  path: string;            // e.g. /rooms/abc
  segments: string[];      // ['rooms', 'abc']
  query: URLSearchParams;
}

const parse = (): Route => {
  const raw = window.location.hash.replace(/^#/, '') || '/';
  const [pathPart, queryPart = ''] = raw.split('?');
  const path = `/${pathPart.replace(/^\/+|\/+$/g, '')}`;
  return { path, segments: path.split('/').filter(Boolean), query: new URLSearchParams(queryPart) };
};

export const navigate = (to: string, { replace = false } = {}) => {
  const hash = `#${to.startsWith('/') ? to : `/${to}`}`;
  if (replace) window.history.replaceState(null, '', hash);
  else window.history.pushState(null, '', hash);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
};

export const href = (to: string) => `#${to.startsWith('/') ? to : `/${to}`}`;

export const useRoute = (): Route => {
  const [route, setRoute] = useState<Route>(parse);
  useEffect(() => {
    const update = () => setRoute(parse());
    window.addEventListener('hashchange', update);
    window.addEventListener('popstate', update);
    return () => {
      window.removeEventListener('hashchange', update);
      window.removeEventListener('popstate', update);
    };
  }, []);
  return route;
};
