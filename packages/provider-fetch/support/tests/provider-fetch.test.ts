import "../../index";
import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from "@excom-dev/heft-rig/node_modules/vitest";
import { waitForEvent } from "@excom-dev/heft-rig/profiles/default/config/test-utils";
import { UIKitLogger } from "@excom-dev/uikit-logger";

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
          json: () => Promise.resolve({ foo: "bar" }),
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
          json: () => Promise.resolve({ error: "bar" }),
        });
      }, 2);
    });
  },
};

describe("provider-fetch", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });
  it("fetches data", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(fetchStubs.success as any);
    const providerFetch = document.createElement("provider-fetch");
    document.body.appendChild(providerFetch);
    await waitForEvent(providerFetch, "provider-fetch-load", () => {
      providerFetch.setAttribute("api-url", "/api/test");
    });
    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/test",
      expect.objectContaining({
        method: "GET",
        headers: {
          Accept: "application/json",
        },
      })
    );
    expect(providerFetch.isLoading).toBe(true);
    expect(providerFetch.isSuccess).toBe(false);
    expect(providerFetch.isError).toBe(false);
    expect(providerFetch.data).toEqual(null);
    // wait for fetch to resolve
    await waitForEvent(providerFetch, "provider-fetch-success");
    expect(providerFetch.isLoading).toBe(false);
    expect(providerFetch.isSuccess).toBe(true);
    expect(providerFetch.isError).toBe(false);
    expect(providerFetch.data?.body).toEqual({ foo: "bar" });
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // can be retriggered
    // providerFetch.dispatchEvent(new CustomEvent("provider-fetch-trigger"));
    fetchSpy.mockRestore();
  });

  it("handles fetch error", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(fetchStubs.error as any);
    const providerFetch = document.createElement("provider-fetch");
    document.body.appendChild(providerFetch);
    UIKitLogger.suppress();
    await waitForEvent(providerFetch, "provider-fetch-load", () => {
      providerFetch.setAttribute("api-url", "/api/test");
    });
    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/test",
      expect.objectContaining({
        method: "GET",
        headers: {
          Accept: "application/json",
        },
      })
    );
    expect(providerFetch.isLoading).toBe(true);
    expect(providerFetch.isSuccess).toBe(false);
    expect(providerFetch.isError).toBe(false);
    expect(providerFetch.data).toEqual(null);
    // wait for fetch to resolve
    await waitForEvent(providerFetch, "provider-fetch-error");
    UIKitLogger.unsuppress();
    expect(providerFetch.isLoading).toBe(false);
    expect(providerFetch.isSuccess).toBe(false);
    expect(providerFetch.isError).toBe(true);
    expect(providerFetch.data?.body).toEqual({ error: "bar" });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    fetchSpy.mockRestore();
  });
});
