// The path the app is served under: "/" at the site root, or the prefix a
// proxy in front serves it under (e.g. "/infra/abc/"). The image's nginx
// writes it into the page's <base href> from the proxy's X-Forwarded-Prefix
// (frontend/nginx.conf.template); without a proxy it stays "/".

/** Plain path segments only, ending in "/": never another origin ("//host/"). */
const shape = /^(\/[A-Za-z0-9_-]+)*\/$/

/** The app's base path, "/" or "/prefix/…/". */
export function basePath(): string {
  const href = document.querySelector('base')?.getAttribute('href') ?? '/'
  return shape.test(href) ? href : '/'
}

/** A path of the app ("/login", "sw.js") as a URL path under the base path. */
export function appPath(path: string): string {
  return basePath() + path.replace(/^\/+/, '')
}

/** The router's basename: the base path without its trailing slash ("/" at the root). */
export function routerBasename(): string {
  return basePath().replace(/\/$/, '') || '/'
}
