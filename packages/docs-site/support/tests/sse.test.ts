import { afterEach, beforeEach, describe, expect, it, vi } from "@excom/nucleus-test";
import { handleSse } from "../../public/service-worker/sse.js";

const request = (path: string) => new Request(`http://localhost${path}`);

/** Reads frames until the stream ends or `limit` chunks arrived. */
const collect = async (reader: ReadableStreamDefaultReader<Uint8Array>) => {
  const decoder = new TextDecoder();
  const chunks: string[] = [];
  for (;;) {
    const read = reader.read();
    await vi.advanceTimersByTimeAsync(1500);
    const { done, value } = await read;
    if (done) return chunks;
    chunks.push(decoder.decode(value));
  }
};

describe("handleSse", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("answers an event stream and 404s unknown paths", async () => {
    const res = handleSse(request("/api/sse/prices"));
    expect(res.headers.get("content-type")).toBe("text/event-stream");
    expect(res.headers.get("cache-control")).toBe("no-cache");
    await res.body!.cancel();
    expect(handleSse(request("/api/sse/nope")).status).toBe(404);
  });

  it("prices: retry first, unnamed JSON frames, ends after 20 events", async () => {
    const chunks = await collect(handleSse(request("/api/sse/prices")).body!.getReader());
    expect(chunks[0]).toBe("retry: 2000\n\n");
    expect(chunks).toHaveLength(21);
    expect(chunks[1]).toMatch(/^id: 1\ndata: \{.*"symbol":"ACME".*\}\n\n$/);
    expect(chunks.slice(1).some((c) => c.includes("event:"))).toBe(false);
  });

  it("prices: ?symbol= pins every quote to that symbol", async () => {
    const chunks = await collect(
      handleSse(request("/api/sse/prices?symbol=GLOBEX")).body!.getReader(),
    );
    const quotes = chunks.slice(1).map((c) => JSON.parse(c.match(/data: (.*)\n/)![1]));
    expect(quotes).toHaveLength(20);
    expect(quotes.every((q) => q.symbol === "GLOBEX")).toBe(true);
  });

  it("prices: without ?symbol the symbols rotate", async () => {
    const chunks = await collect(handleSse(request("/api/sse/prices")).body!.getReader());
    const symbols = chunks.slice(1, 4).map((c) => JSON.parse(c.match(/data: (.*)\n/)![1]).symbol);
    expect(symbols).toEqual(["ACME", "GLOBEX", "INITECH"]);
  });

  it("orders: alternating named events, ends after 12 events", async () => {
    const chunks = await collect(handleSse(request("/api/sse/orders")).body!.getReader());
    expect(chunks).toHaveLength(13);
    expect(chunks[1]).toMatch(/^event: order-created\nid: 1\ndata: \{"id":1000,"item":"Kettle"\}\n\n$/);
    expect(chunks[2]).toMatch(/^event: order-shipped\nid: 2\ndata: \{"id":1000/);
  });

  it("cancel() stops the timer", async () => {
    const res = handleSse(request("/api/sse/prices"));
    expect(vi.getTimerCount()).toBe(1);
    await res.body!.cancel();
    expect(vi.getTimerCount()).toBe(0);
  });
});
