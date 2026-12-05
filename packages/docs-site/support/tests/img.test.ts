import { afterEach, beforeEach, describe, expect, it, vi } from "@excom/nucleus-test";
import { handleApi } from "../../public/service-worker/api.js";
import { handleImg } from "../../public/service-worker/img.js";

const request = (path: string) => new Request(`http://localhost${path}`);

describe("handleImg", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("slow: answers a sized, uncached SVG after `delay-ms`", async () => {
    const settled = vi.fn();
    const pending = handleImg(request("/api/img/slow?delay-ms=1500&w=200&h=100")).then(settled);
    await vi.advanceTimersByTimeAsync(1499);
    expect(settled).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await pending;
    const res: Response = settled.mock.calls[0][0];
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/svg+xml");
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = await res.text();
    expect(body).toMatch(/^<svg [^>]*width="200" height="100"/);
    expect(body).toContain("200 × 100");
  });

  it("defaults to 480 × 320, no delay", async () => {
    const body = await (await handleImg(request("/api/img/slow"))).text();
    expect(body).toMatch(/width="480" height="320"/);
  });

  it("flaky: 503 `fails` times per URL, then the image, then starts over", async () => {
    const statuses = async (path: string, n: number) => {
      const out: number[] = [];
      for (let i = 0; i < n; i++) out.push((await handleImg(request(path))).status);
      return out;
    };
    expect(await statuses("/api/img/flaky?fails=2", 6)).toEqual([503, 503, 200, 503, 503, 200]);
    expect(await statuses("/api/img/flaky?fails=1&w=10", 2)).toEqual([503, 200]);
    expect(await statuses("/api/img/flaky", 1)).toEqual([200]);
  });

  it("missing and unknown paths are 404", async () => {
    expect((await handleImg(request("/api/img/missing"))).status).toBe(404);
    expect((await handleImg(request("/api/img/nope"))).status).toBe(404);
  });

  it("is routed from /api/img/", async () => {
    expect((await handleApi(request("/api/img/missing"))).status).toBe(404);
  });
});
