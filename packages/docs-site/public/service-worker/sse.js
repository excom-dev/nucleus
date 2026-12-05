/*
 * Mock Server-Sent Events streams for the `provider-sse` demos. Each stream
 * emits on an interval and ends after `count` events, so the browser's own
 * reconnect (after `retry`) is visible. `?symbol=` filters the prices.
 */
const RETRY_MS = 2000;

const STREAMS = {
  "/api/sse/prices": {
    intervalMs: 1000,
    count: 20,
    event: (i, params) => ({
      data: {
        symbol: params.get("symbol") || ["ACME", "GLOBEX", "INITECH"][i % 3],
        price: (100 + ((i * 37) % 50) + i / 10).toFixed(2),
        change: i % 2 ? "+0.4%" : "-0.2%",
      },
    }),
  },
  "/api/sse/orders": {
    intervalMs: 1500,
    count: 12,
    event: (i) => ({
      name: i % 2 ? "order-shipped" : "order-created",
      data: { id: 1000 + Math.floor(i / 2), item: ["Kettle", "Lamp", "Desk"][Math.floor(i / 2) % 3] },
    }),
  },
};

const frame = (i, { name, data }) =>
  [name && `event: ${name}`, `id: ${i + 1}`, `data: ${JSON.stringify(data)}`]
    .filter(Boolean)
    .join("\n") + "\n\n";

export function handleSse(request) {
  const { pathname, searchParams } = new URL(request.url);
  const stream = STREAMS[pathname];
  if (!stream) return new Response("Not found", { status: 404 });
  const encoder = new TextEncoder();
  const state = { timer: null };
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode(`retry: ${RETRY_MS}\n\n`));
      const sent = { n: 0 };
      state.timer = setInterval(() => {
        controller.enqueue(
          encoder.encode(frame(sent.n, stream.event(sent.n, searchParams))),
        );
        sent.n += 1;
        if (sent.n >= stream.count) {
          clearInterval(state.timer);
          controller.close();
        }
      }, stream.intervalMs);
    },
    cancel() {
      clearInterval(state.timer);
    },
  });
  return new Response(body, {
    headers: {
      "content-type": "text/event-stream",
      "cache-control": "no-cache",
    },
  });
}
