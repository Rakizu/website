export const DEFAULT_ROOT_DOMAIN = 'smpit-thoriquljannah.sch.id';

export function getRootDomain(): string {
  return process.env.NEXT_PUBLIC_ROOT_DOMAIN?.trim().toLowerCase() || DEFAULT_ROOT_DOMAIN;
}

export function isSubdomainRoutingEnabled(): boolean {
  return process.env.NEXT_PUBLIC_SPMB_SUBDOMAIN_ENABLED !== 'false';
}

export function stripPort(host: string | null | undefined): string {
  if (!host) return '';
  return host.split(',')[0].trim().toLowerCase().replace(/:\d+$/, '');
}

function extractPort(host: string | null | undefined): string {
  if (!host) return '';
  const first = host.split(',')[0].trim();
  const idx = first.indexOf(':');
  return idx >= 0 ? first.slice(idx + 1) : '';
}

export function isSpmbHost(host: string | null | undefined): boolean {
  const hostname = stripPort(host);
  if (!hostname) return false;
  return hostname === `spmb.${getRootDomain()}` || hostname === 'spmb.localhost';
}

export function isCanonicalMainHost(host: string | null | undefined): boolean {
  const hostname = stripPort(host);
  if (!hostname) return false;
  const rootDomain = getRootDomain();
  return hostname === rootDomain || hostname === `www.${rootDomain}`;
}

export function getSharedCookieDomain(host: string | null | undefined): string | undefined {
  const hostname = stripPort(host);
  if (!hostname) return undefined;
  const rootDomain = getRootDomain();
  // Scope cookies only on the owned root domain so localhost and PSL hosts (.vercel.app) stay valid.
  if (hostname === rootDomain || hostname.endsWith(`.${rootDomain}`)) {
    return `.${rootDomain}`;
  }
  return undefined;
}

export function normalizeSpmbSubpath(subpath: string): string {
  if (!subpath) return '/';
  const trimmed = subpath.trim();
  if (!trimmed || trimmed === '/') return '/';
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

export function buildSpmbHref(subpath: string, currentHost?: string | null): string {
  const normalized = normalizeSpmbSubpath(subpath);
  const queryIdx = normalized.indexOf('?');
  const pathPart = queryIdx >= 0 ? normalized.slice(0, queryIdx) || '/' : normalized;
  const queryPart = queryIdx >= 0 ? normalized.slice(queryIdx) : '';

  if (isSpmbHost(currentHost)) {
    return `${pathPart}${queryPart}`;
  }

  if (isCanonicalMainHost(currentHost) && isSubdomainRoutingEnabled()) {
    const cleanPath = pathPart === '/' ? '' : pathPart;
    return `https://spmb.${getRootDomain()}${cleanPath}${queryPart}`;
  }

  const localPath = pathPart === '/' ? '/spmb' : `/spmb${pathPart}`;
  return `${localPath}${queryPart}`;
}

export function buildSchoolHomeHref(currentHost?: string | null): string {
  const hostname = stripPort(currentHost);
  if (!hostname) return '/';
  const rootDomain = getRootDomain();

  if (hostname === `spmb.${rootDomain}`) {
    return `https://${rootDomain}`;
  }
  if (hostname === 'spmb.localhost') {
    const port = extractPort(currentHost);
    return `http://localhost${port ? `:${port}` : ''}`;
  }
  return '/';
}

export function buildMainOriginFromSpmbHost(currentHost: string, protocol = 'https:'): string {
  const hostname = stripPort(currentHost);
  const rootDomain = getRootDomain();
  if (hostname === `spmb.${rootDomain}`) {
    return `https://${rootDomain}`;
  }
  const port = extractPort(currentHost);
  return `${protocol}//localhost${port ? `:${port}` : ''}`;
}
