// PostHog reverse proxy. `next.config.ts` rewrites() cannot attach headers to
// an external rewrite response, so this route handler performs the proxying and
// stamps the same baseline security headers the rest of the site gets from
// next.config.ts headers(). Route handlers shadow the afterFiles rewrites, so
// the next.config.ts rewrite entries for /ingest/* were removed.
import type { NextRequest } from "next/server";

const US_HOST = "https://us.i.posthog.com";
const US_ASSETS_HOST = "https://us-assets.i.posthog.com";

// Same baseline as the headers() rule in next.config.ts.
const BASELINE_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

// Never forwarded upstream; also drop content-length because the forwarded
// body is a fresh stream, and accept-encoding so the upstream response body is
// uncompressed and its length/encoding headers stay truthful. `expect` is
// dropped because the handler answers with its own fetch: forwarding
// `Expect: 100-continue` to undici makes the upstream wait for a body
// confirmation this proxy never sends, which stalls the request.
const STRIP_REQUEST_HEADERS = new Set([
  "host",
  "connection",
  "keep-alive",
  "transfer-encoding",
  "upgrade",
  "content-length",
  "accept-encoding",
  "expect",
]);

// Hop-by-hop and transport headers must not be copied onto the handler response.
const STRIP_RESPONSE_HEADERS = new Set([
  "connection",
  "keep-alive",
  "transfer-encoding",
  "upgrade",
  "content-encoding",
  "content-length",
]);

// The static path is served from the dedicated assets host, mirroring the
// rewrite rules this handler replaces.
function upstreamUrl(pathname: string, search: string): string {
  if (pathname.startsWith("/ingest/static/")) {
    return `${US_ASSETS_HOST}/static/${pathname.slice("/ingest/static/".length)}${search}`;
  }
  return `${US_HOST}/${pathname.slice("/ingest/".length)}${search}`;
}

async function proxy(request: NextRequest): Promise<Response> {
  const upstream = upstreamUrl(request.nextUrl.pathname, request.nextUrl.search);

  const headers = new Headers();
  request.headers.forEach((value, key) => {
    if (!STRIP_REQUEST_HEADERS.has(key.toLowerCase())) {
      headers.set(key, value);
    }
  });

  const body = request.body !== null && request.method !== "GET" && request.method !== "HEAD"
    ? request.body
    : undefined;

  let response: Response;
  try {
    response = await fetch(upstream, {
      method: request.method,
      headers,
      body,
      // Propagate client cancellation: if the browser disconnects mid-upload,
      // the upstream request is aborted instead of draining the payload for a
      // client that will never read the response.
      signal: request.signal,
      // @ts-expect-error -- duplex is required by undici when streaming a body
      duplex: "half",
      redirect: "manual",
      cache: "no-store",
    });
  } catch {
    return new Response("upstream unreachable", { status: 502 });
  }

  const responseHeaders = new Headers();
  response.headers.forEach((value, key) => {
    if (!STRIP_RESPONSE_HEADERS.has(key.toLowerCase())) {
      responseHeaders.set(key, value);
    }
  });
  for (const [key, value] of Object.entries(BASELINE_HEADERS)) {
    responseHeaders.set(key, value);
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: responseHeaders,
  });
}

export const GET = proxy;
export const HEAD = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
export const OPTIONS = proxy;

// Analytics traffic must never be cached or statically analyzed.
export const dynamic = "force-dynamic";
