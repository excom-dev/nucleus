/*
 * Mock images for the `super-img` demos: generated SVGs, never cached.
 * `w` / `h` size them (default 480 × 320).
 * - `/api/img/slow?delay-ms=1500` answers after the delay
 * - `/api/img/flaky?fails=2` answers 503 `fails` times per URL, then the
 *   image (and starts over, so the demo repeats)
 * - `/api/img/missing` (and any other path) is a 404
 */
// per URL, for the service worker's lifetime
const failures = new Map();

const svg = (w, h) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
  `<defs><linearGradient id="g" x2="1" y2="1"><stop offset="0" stop-color="#5b8def"/><stop offset="1" stop-color="#b66dd8"/></linearGradient></defs>` +
  `<rect width="100%" height="100%" fill="url(#g)"/>` +
  `<circle cx="${w * 0.72}" cy="${h * 0.34}" r="${Math.min(w, h) * 0.14}" fill="#fff" fill-opacity=".55"/>` +
  `<path d="M0 ${h} L${w * 0.32} ${h * 0.5} L${w * 0.58} ${h * 0.78} L${w * 0.76} ${h * 0.62} L${w} ${h} Z" fill="#1d2b53" fill-opacity=".6"/>` +
  `<text x="50%" y="${h - 16}" text-anchor="middle" font-family="sans-serif" font-size="${Math.max(10, Math.round(h / 16))}" fill="#fff">${w} × ${h}</text>` +
  `</svg>`;

const NO_STORE = { "cache-control": "no-store" };

const image = (params) => {
  const size = (name, fallback) =>
    Math.min(2000, Math.max(1, Number(params.get(name)) || fallback));
  return new Response(svg(size("w", 480), size("h", 320)), {
    headers: { "content-type": "image/svg+xml", ...NO_STORE },
  });
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function handleImg(request) {
  const url = new URL(request.url);
  const params = url.searchParams;
  switch (url.pathname) {
    case "/api/img/slow": {
      const ms = Math.min(10_000, Number(params.get("delay-ms")) || 0);
      if (ms) await sleep(ms);
      return image(params);
    }
    case "/api/img/flaky": {
      const key = url.pathname + url.search;
      const failed = failures.get(key) ?? 0;
      if (failed < (Number(params.get("fails")) || 0)) {
        failures.set(key, failed + 1);
        return new Response("Service Unavailable", { status: 503, headers: NO_STORE });
      }
      failures.delete(key);
      return image(params);
    }
    default:
      return new Response("Not found", { status: 404, headers: NO_STORE });
  }
}
