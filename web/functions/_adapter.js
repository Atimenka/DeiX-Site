const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; connect-src 'self' https://challenges.cloudflare.com https://*.supabase.co; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
};

/** Adapt the existing Vercel-style (req, res) handler to a Pages Request. */
export async function runApi(context, handler) {
  const { request } = context;
  const url = new URL(request.url);
  const headers = Object.fromEntries(request.headers.entries());
  headers.host = url.host;
  headers['x-forwarded-host'] = url.host;
  // Never trust a client-provided X-Real-IP; Cloudflare overwrites CF-Connecting-IP.
  headers['x-real-ip'] = headers['cf-connecting-ip'] || '';

  const req = {
    method: request.method,
    url: `${url.pathname}${url.search}`,
    headers,
    socket: { remoteAddress: headers['cf-connecting-ip'] || 'unknown' },
    body: request.method === 'GET' || request.method === 'HEAD' ? undefined : await request.text(),
  };

  const responseHeaders = new Headers();
  let statusCode = 200;
  let responseBody;
  let ended = false;
  const res = {
    deixLang: undefined,
    get statusCode() { return statusCode; },
    set statusCode(value) { statusCode = Number(value) || 200; },
    setHeader(name, value) {
      const key = String(name);
      if (Array.isArray(value)) {
        responseHeaders.delete(key);
        for (const item of value) responseHeaders.append(key, String(item));
      } else {
        responseHeaders.set(key, String(value));
      }
    },
    getHeader(name) { return responseHeaders.get(String(name)); },
    end(value) {
      if (value !== undefined && value !== null) responseBody = value;
      ended = true;
      return this;
    },
  };

  try {
    await handler(req, res);
    if (!ended) res.end();
  } catch (error) {
    console.error('Pages API adapter error:', error && error.message);
    statusCode = 500;
    responseHeaders.set('Content-Type', 'application/json; charset=utf-8');
    responseHeaders.set('Cache-Control', 'no-store');
    responseBody = JSON.stringify({ ok: false, error: 'Внутренняя ошибка сервера' });
  }

  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    if (!responseHeaders.has(name)) responseHeaders.set(name, value);
  }
  if (!responseHeaders.has('Cache-Control')) responseHeaders.set('Cache-Control', 'no-store');

  // Response forbids bodies for 204 and 304 statuses.
  if (statusCode === 204 || statusCode === 304 || request.method === 'HEAD') responseBody = null;
  return new Response(responseBody ?? null, { status: statusCode, headers: responseHeaders });
}
