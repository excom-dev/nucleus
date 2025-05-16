// @vitest-environment happy-dom
import { describe, it, expect, vi, afterEach } from "vitest";
import "./define";

const fetchStubs = {
  success: () => {
    // resolve after 2ms
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          ok: true,
          status: 200,
          statusText: "OK",
          headers: new Headers({
            "content-type": "application/json",
          }),
          bodyUsed: false,
          redirected: false,
          type: "basic",
          url: "/api/test",
          text: () => Promise.resolve(""),
          blob: () => Promise.resolve(new Blob()),
          formData: () => Promise.resolve(new FormData()),
          arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)),
          json: () => ({ foo: "bar" }),
        });
      }, 2);
    });
  },
  error: () => {
    // resolve after 2ms
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          ok: false,
          status: 500,
          statusText: "Internal Server Error",
          headers: new Headers({
            "content-type": "application/json",
          }),
          bodyUsed: false,
          redirected: false,
          type: "basic",
          url: "/api/test",
          text: () => Promise.resolve(""),
          blob: () => Promise.resolve(new Blob()),
          formData: () => Promise.resolve(new FormData()),
          arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)),
          json: () => ({ error: "bar" }),
        });
      }, 2);
    });
  },
};

describe("data-fetcher", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });
  it("fetches data", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(fetchStubs.success as any);
    const dataFetcher = document.createElement("data-fetcher");
    document.body.appendChild(dataFetcher);
    dataFetcher.setAttribute("action", "/api/test");
    await new Promise((r) => setTimeout(r, 1));
    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/test",
      expect.objectContaining({
        method: "GET",
        headers: {
          Accept: "application/json",
        },
      })
    );
    expect(dataFetcher.isLoading).toBe(true);
    expect(dataFetcher.isSuccess).toBe(false);
    expect(dataFetcher.isError).toBe(false);
    expect(dataFetcher.data).toEqual(undefined);
    // wait for fetch to resolve
    await new Promise((r) => setTimeout(r, 3));
    expect(dataFetcher.isLoading).toBe(false);
    expect(dataFetcher.isSuccess).toBe(true);
    expect(dataFetcher.isError).toBe(false);
    expect(dataFetcher.data?.body).toEqual({ foo: "bar" });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    fetchSpy.mockRestore();
  });

  it("handles fetch error", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(fetchStubs.error as any);
    const dataFetcher = document.createElement("data-fetcher");
    document.body.appendChild(dataFetcher);
    dataFetcher.setAttribute("action", "/api/test");
    await new Promise((r) => setTimeout(r, 1));
    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/test",
      expect.objectContaining({
        method: "GET",
        headers: {
          Accept: "application/json",
        },
      })
    );
    expect(dataFetcher.isLoading).toBe(true);
    expect(dataFetcher.isSuccess).toBe(false);
    expect(dataFetcher.isError).toBe(false);
    expect(dataFetcher.data).toEqual(undefined);
    // wait for fetch to resolve
    await new Promise((r) => setTimeout(r, 3));
    expect(dataFetcher.isLoading).toBe(false);
    expect(dataFetcher.isSuccess).toBe(false);
    expect(dataFetcher.isError).toBe(true);
    expect(dataFetcher.data?.body).toEqual({ error: "bar" });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    fetchSpy.mockRestore();
  });
});
