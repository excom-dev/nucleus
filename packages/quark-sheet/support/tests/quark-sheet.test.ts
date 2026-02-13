import "../../index";
import {
  afterAll,
  afterEach,
  describe,
  expect,
  it,
} from "@excom-dev/heft-rig/node_modules/vitest";
import { waitForEvent } from "@excom-dev/heft-rig/profiles/default/config/test-utils";
import { UIKitLogger } from "@excom-dev/uikit-logger";

const vi = (globalThis as any).vi;

vi.mock("@excom-dev/uikit-utils", async () => {
  const actual = (await vi.importActual(
    "@excom-dev/uikit-utils"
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

describe("quark-sheet", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });
  it("builds quark sheet", async () => {
    const quarkSheet = document.createElement("quark-sheet");
    const quarkText = `
        main[data-test="abc"] span {
            data-test: "def";
        }
    `;
    quarkSheet.textContent = quarkText;
    const main = document.createElement("main");
    const span = document.createElement("span");
    main.appendChild(span);
    document.body.appendChild(quarkSheet);
    document.body.appendChild(main);

    expect(quarkSheet.isLoading).toBe(false);
    expect(quarkSheet.isSuccess).toBe(true);
    expect(quarkSheet.isError).toBe(false);
    expect(quarkSheet.quarkInstance).toBeDefined();
    // change args and fetch
    const qi = quarkSheet.quarkInstance!;
    vi.spyOn(qi, "unregister");
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      // extra rule needed. otherwise quarkText will be the same, thus not triggering
      // onProp callbacks
      .mockImplementation(() =>
        Promise.resolve({
          text: () =>
            Promise.resolve(quarkText + " extra-rule {autofocus: '';}"),
        })
      );
    quarkSheet.textContent = "";
    quarkSheet.srcUrl = "/public/my-sheet";
    expect(quarkSheet.isLoading).toBe(true);
    expect(quarkSheet.isSuccess).toBe(false);
    expect(quarkSheet.isError).toBe(false);
    await waitForEvent(quarkSheet, "quark-sheet-success");
    expect(fetchSpy).toHaveBeenCalledWith(
      "/public/my-sheet",
      expect.any(Object)
    );
    expect(quarkSheet.isLoading).toBe(false);
    expect(quarkSheet.isSuccess).toBe(true);
    expect(quarkSheet.isError).toBe(false);
    expect(qi.unregister).toHaveBeenCalled();
    // will re-register if modules are fetched
    vi.stubGlobal("location", {
      origin: "/",
    });
    const qi2 = quarkSheet.quarkInstance!;
    vi.spyOn(qi2, "unregister");
    expect(qi).not.toBe(qi2);

    quarkSheet.defaultModule = "/my-module";
    expect(quarkSheet.isLoading).toBe(true);
    expect(quarkSheet.isSuccess).toBe(false);
    expect(quarkSheet.isError).toBe(false);
    await waitForEvent(quarkSheet, "quark-sheet-success");
    expect(quarkSheet.isLoading).toBe(false);
    expect(quarkSheet.isSuccess).toBe(true);
    expect(quarkSheet.isError).toBe(false);
    expect(qi2.unregister).toHaveBeenCalled();

    // should fail if bad url
    UIKitLogger.suppress();
    quarkSheet.defaultModule = "/my-module-bad";
    expect(quarkSheet.isLoading).toBe(true);
    expect(quarkSheet.isSuccess).toBe(false);
    expect(quarkSheet.isError).toBe(false);
    await waitForEvent(quarkSheet, "quark-sheet-error");
    UIKitLogger.unsuppress();
    expect(quarkSheet.isLoading).toBe(false);
    expect(quarkSheet.isSuccess).toBe(false);
    expect(quarkSheet.isError).toBe(true);

    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  afterAll(() => {
    vi.restoreAllMocks();
  });
});
