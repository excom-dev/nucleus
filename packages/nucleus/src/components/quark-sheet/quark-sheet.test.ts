// @vitest-environment happy-dom
import { describe, it, expect, vi, afterEach } from "vitest";
import "./define";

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
    `
    quarkSheet.textContent = quarkText;
    const main = document.createElement("main");
    const span = document.createElement("span");
    main.appendChild(span);
    document.body.appendChild(quarkSheet);
    document.body.appendChild(main);

    expect(quarkSheet.isSuccess).toBe(true);
    expect(quarkSheet.isError).toBe(false);
    expect(quarkSheet.quarkInstance).toBeDefined();
    expect(quarkSheet.quarkArgs).toEqual({
      sheetElement: quarkSheet,
      src: quarkText,
      modules: { dfault: {} },
    });

    // change args and fetch
    const qi = quarkSheet.quarkInstance;
    vi.spyOn(qi, "unregister");
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation((() => ({text: () => quarkText})) as any);
    quarkSheet.textContent = "";
    quarkSheet.srcUrl = "/public/my-sheet";
    expect(quarkSheet.isLoading).toBe(true);
    expect(quarkSheet.isSuccess).toBe(false);
    expect(quarkSheet.isError).toBe(false);
    await new Promise((r) => setTimeout(r, 1));
    expect(fetchSpy).toHaveBeenCalledWith("/public/my-sheet", expect.any(Object));
    expect(qi.unregister).toHaveBeenCalled();
    // restore spy
    fetchSpy.mockRestore();
  });
});
