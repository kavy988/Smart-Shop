type EndpointOptions = {
  origin: string;
  configuredEndpoint?: string;
  storedEndpoint?: unknown;
  legacyEndpoint?: unknown;
};

const localHosts = new Set(['localhost', '127.0.0.1', '[::1]']);
const staticPorts = new Set(['5500', '5173', '4173']);

/** Resolve the API independently of the port serving the website files. */
export function resolveModelEndpoint(options: EndpointOptions): string {
  const origin = new URL(options.origin);
  const local = localHosts.has(origin.hostname);
  const fallback = options.configuredEndpoint?.trim()
    || (local ? 'http://127.0.0.1:8000/api/rank' : new URL('/api/rank', origin).toString());
  const stored = typeof options.storedEndpoint === 'string'
    ? options.storedEndpoint
    : typeof options.legacyEndpoint === 'string' && options.legacyEndpoint.trim()
      ? options.legacyEndpoint : undefined;
  if (stored === undefined) return fallback;
  if (!stored.trim()) return ''; // Preserve an intentional disconnect.
  try {
    const url = new URL(stored);
    const rankingPath = ['/rank', '/api/rank'].includes(url.pathname);
    if (rankingPath && url.origin === origin.origin && url.pathname === '/rank') return fallback;
    if (rankingPath && localHosts.has(url.hostname)
      && (staticPorts.has(url.port) || !local && url.port === '8000')) return fallback;
  } catch {
    return fallback;
  }
  return stored;
}
