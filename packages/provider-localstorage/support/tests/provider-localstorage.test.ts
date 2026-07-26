import {
  afterEach,
  describe,
  expect,
  fixture,
  it,
  vi,
} from "@excom-dev/heft-rig/profiles/default/config/test-utils";
import "../../index";

describe("provider-localstorage", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("reads data from localStorage", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
    });
    store.set("test-key", JSON.stringify({ ok: true }));

    const el = fixture<HTMLProviderLocalstorageElement>(
      `<provider-localstorage></provider-localstorage>`,
    );
    el.setAttribute("key-name", "test-key");

    expect(el).dom.to.equalTag(
      `<provider-localstorage is-success key-name="test-key"></provider-localstorage>`,
    );
    expect(el.data).toEqual({ ok: true });
  });
});
