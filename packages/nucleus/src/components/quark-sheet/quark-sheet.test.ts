// @vitest-environment happy-dom
import { describe, it, expect, vi, afterEach } from "vitest";
import "./define";
import { waitForEvent } from "../../common/test-utils";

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
    vi.mock("/my-module", () => ({
      default: vi.fn(),
      namedExport: vi.fn(),
    }));
    const qi2 = quarkSheet.quarkInstance!;
    vi.spyOn(qi2, "unregister");
    expect(qi).not.toBe(qi2);

    quarkSheet.defaultModule = "/my-module";
    expect(quarkSheet.isLoading).toBe(true);
    expect(quarkSheet.isSuccess).toBe(false);
    expect(quarkSheet.isError).toBe(false);
    console.log("should be true ----->>>>>", quarkSheet.isLoading);
    await waitForEvent(quarkSheet, "quark-sheet-success");
    console.log("should be false ----->>>>>", quarkSheet.isLoading);
    expect(quarkSheet.isLoading).toBe(false);
    expect(quarkSheet.isSuccess).toBe(true);
    expect(quarkSheet.isError).toBe(false);
    expect(qi2.unregister).toHaveBeenCalled();

    // should fail if bad url
    quarkSheet.defaultModule = "/my-module-bad";
    expect(quarkSheet.isLoading).toBe(true);
    expect(quarkSheet.isSuccess).toBe(false);
    expect(quarkSheet.isError).toBe(false);
    await waitForEvent(quarkSheet, "quark-sheet-error");
    expect(quarkSheet.isLoading).toBe(false);
    expect(quarkSheet.isSuccess).toBe(false);
    expect(quarkSheet.isError).toBe(true);

    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
});
