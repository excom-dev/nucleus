import "../../index";
import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from "@excom-dev/heft-rig/node_modules/vitest";

describe("provider-localstorage", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.unstubAllGlobals();
  });

  it("reads data from localStorage", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
    });
    store.set("test-key", JSON.stringify({ ok: true }));

    const el = document.createElement("provider-localstorage");
    document.body.appendChild(el);
    el.setAttribute("key-name", "test-key");

    expect(el.data).toEqual({ ok: true });
    expect(el.isSuccess).toBe(true);
    expect(el.isError).toBe(false);
  });
});
