import "../../index";
import {
  afterEach,
  describe,
  expect,
  fixture,
  it,
  wait,
  waitForEvent,
} from "@excom-dev/heft-rig/profiles/default/config/test-utils";
import { UIKitLogger } from "@excom-dev/uikit-logger";

const vi = (globalThis as any).vi;

vi.mock("@excom-dev/uikit-utils", async () => {
  const actual = (await vi.importActual(
    "@excom-dev/uikit-utils",
  )) as typeof import("@excom-dev/uikit-utils");
  return {
    ...actual,
    resolveModuleReference: vi.fn(async (ref: string) => {
      if (ref === "/my-module") {
        return { default: vi.fn(), fooExport: vi.fn() };
      }
      if (ref === "/my-module-bad") {
        throw new Error("bad module");
      }
      return actual.resolveModuleReference(ref);
    }),
  };
});

const quarkSrc = `main[data-test="abc"] span { data-test: "def"; }`;
const ignoreQId = { ignoreAttributes: ["q-id"] };

describe("quark-sheet", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("defines the quark-sheet custom element", () => {
    expect(customElements.get("quark-sheet")).toBeTruthy();
  });

  it("builds quark from inline text content on connect", () => {
    const el = fixture<HTMLQuarkSheetElement>(
      `<quark-sheet>${quarkSrc}</quark-sheet>`,
    );

    expect(el).dom.to.equalTag(
      `<quark-sheet is-success></quark-sheet>`,
      ignoreQId,
    );
    expect(el.quarkInstance).toBeDefined();
  });

  it("does not build quark when text content is empty", () => {
    const el = fixture<HTMLQuarkSheetElement>(
      `<quark-sheet></quark-sheet>`,
    );

    expect(el.isSuccess).toBeFalsy();
    expect(el.quarkInstance).toBeFalsy();
  });

  it("fetches and builds quark from srcUrl", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(() =>
        Promise.resolve({
          text: () => Promise.resolve(quarkSrc),
        } as Response),
      );

    const el = fixture<HTMLQuarkSheetElement>(
      `<quark-sheet src-url="/public/my-sheet"></quark-sheet>`,
    );

    expect(el).dom.to.equalTag(
      `<quark-sheet is-loading src-url="/public/my-sheet"></quark-sheet>`,
    );

    await waitForEvent(el, "quark-sheet-success");

    expect(fetchSpy).toHaveBeenCalledWith(
      "/public/my-sheet",
      expect.any(Object),
    );
    expect(el).dom.to.equalTag(
      `<quark-sheet is-success src-url="/public/my-sheet"></quark-sheet>`,
      ignoreQId,
    );
    expect(el.quarkInstance).toBeDefined();
  });

  it("unregisters previous quark when srcUrl changes", async () => {
    const el = fixture<HTMLQuarkSheetElement>(
      `<quark-sheet>${quarkSrc}</quark-sheet>`,
    );

    const qi = el.quarkInstance!;
    vi.spyOn(qi, "unregister");

    vi.spyOn(globalThis, "fetch").mockImplementation(() =>
      Promise.resolve({
        text: () =>
          Promise.resolve(quarkSrc + " extra-rule { autofocus: ''; }"),
      } as Response),
    );

    el.textContent = "";
    el.srcUrl = "/public/new-sheet";

    await waitForEvent(el, "quark-sheet-success");

    expect(qi.unregister).toHaveBeenCalled();
    expect(el.quarkInstance).not.toBe(qi);
  });

  it("fetches and registers module via defaultModule", async () => {
    vi.stubGlobal("location", { origin: "/" });

    const el = fixture<HTMLQuarkSheetElement>(
      `<quark-sheet>${quarkSrc}</quark-sheet>`,
    );

    const qi = el.quarkInstance!;
    vi.spyOn(qi, "unregister");

    el.defaultModule = "/my-module";

    expect(el.isLoading).toBe(true);

    await waitForEvent(el, "quark-sheet-success");

    expect(el).dom.to.equalTag(
      `<quark-sheet is-success default-module="/my-module"></quark-sheet>`,
      ignoreQId,
    );
    expect(qi.unregister).toHaveBeenCalled();

    vi.unstubAllGlobals();
  });

  it("sets error state when module fetch fails", async () => {
    UIKitLogger.suppress();

    const el = fixture<HTMLQuarkSheetElement>(
      `<quark-sheet>${quarkSrc}</quark-sheet>`,
    );

    el.defaultModule = "/my-module-bad";

    expect(el.isLoading).toBe(true);

    await waitForEvent(el, "quark-sheet-error");

    UIKitLogger.unsuppress();

    expect(el).dom.to.equalTag(
      `<quark-sheet is-error default-module="/my-module-bad"></quark-sheet>`,
      ignoreQId,
    );
  });

  it("sets error state when src fetch rejects", async () => {
    UIKitLogger.suppress();

    vi.spyOn(globalThis, "fetch").mockImplementation(() =>
      Promise.reject(new Error("network error")),
    );

    const el = fixture<HTMLQuarkSheetElement>(
      `<quark-sheet src-url="/bad-url"></quark-sheet>`,
    );

    await waitForEvent(el, "quark-sheet-error");

    UIKitLogger.unsuppress();

    expect(el).dom.to.equalTag(
      `<quark-sheet is-error src-url="/bad-url"></quark-sheet>`,
    );
  });

  it("emits quark-sheet-loading when loading starts", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(
      () => new Promise(() => {}),
    );

    const el = fixture<HTMLQuarkSheetElement>(
      `<quark-sheet></quark-sheet>`,
    );

    const loadingPromise = waitForEvent(el, "quark-sheet-loading", () => {
      el.srcUrl = "/slow-url";
    });

    await loadingPromise;

    expect(el.isLoading).toBe(true);
  });

  it("re-registers quark when reconnected", () => {
    const el = fixture<HTMLQuarkSheetElement>(
      `<quark-sheet>${quarkSrc}</quark-sheet>`,
    );

    const qi = el.quarkInstance!;
    vi.spyOn(qi, "register");

    el.remove();
    document.body.appendChild(el);

    expect(qi.register).toHaveBeenCalled();
  });

  it("unregisters quark on disconnect", async () => {
    const el = fixture<HTMLQuarkSheetElement>(
      `<quark-sheet>${quarkSrc}</quark-sheet>`,
    );

    const qi = el.quarkInstance!;
    vi.spyOn(qi, "unregister");

    el.remove();
    await wait(0);

    expect(qi.unregister).toHaveBeenCalled();
  });

  it("quark mutates desired elements", async () => {
    // Sheet + target must share a parent — Quark scopes rules to
    // `*:has(>[q-id])` under the sheet's host.
    const root = fixture<HTMLElement>(
      `<section>
        <quark-sheet>${quarkSrc}</quark-sheet>
        <main data-test="abc">
          <span></span>
        </main>
      </section>`,
    );

    // Attribute paints are scheduled on the next macrotask.
    await wait(0);
    expect(root.querySelector("span")?.getAttribute("data-test")).toBe("def");
  });
});
