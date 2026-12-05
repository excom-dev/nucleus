import {
  afterEach,
  describe,
  expect,
  fixture,
  it,
  vi,
  wait,
} from "@excom/nucleus-test";
import { invokeCommand } from "@excom/neutron";
import "../../index";
import { removeClipboard, resetClipboard, stubClipboard } from "./fake-clipboard";

const mount = (attrs = "", inner = "") =>
  fixture<HTMLClipboardCopyElement>(
    `<clipboard-copy ${attrs}>${inner}</clipboard-copy>`
  );

/** Flush microtasks (fake timers block `wait`). */
const settle = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

/** Invoke `--copy` from a button, then let the write settle. */
const copy = async (el: Element) => {
  invokeCommand(el, "--copy", document.createElement("button"));
  await wait(0);
};

describe("clipboard-copy", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.useRealTimers();
    vi.restoreAllMocks();
    resetClipboard();
  });

  it("copies its own trimmed text, sets did-copy and fires success", async () => {
    const writeText = stubClipboard();
    const el = mount("", "  https://example.com/join \n");
    const success = vi.fn();
    el.parentElement!.addEventListener("clipboard-copy-success", success);

    await copy(el);

    expect(writeText).toHaveBeenCalledWith("https://example.com/join");
    expect(el.hasAttribute("did-copy")).toBe(true);
    expect(el.hasAttribute("is-error")).toBe(false);
    expect(success).toHaveBeenCalledTimes(1);
    expect(success.mock.calls[0][0].detail).toEqual({
      text: "https://example.com/join",
    });
  });

  it("copies a field's value untouched through target-ref", async () => {
    const writeText = stubClipboard();
    document.body.innerHTML = `<input id="key" value="  sk-123 " />`;
    const el = mount(`target-ref="#key"`, "own text");

    await copy(el);

    expect(writeText).toHaveBeenCalledWith("  sk-123 ");
  });

  it.each(["textarea", "output"])("reads the value of a %s", async (tag) => {
    const writeText = stubClipboard();
    document.body.innerHTML = `<${tag} id="f"></${tag}>`;
    (document.getElementById("f") as HTMLTextAreaElement).value = " v ";
    const el = mount(`target-ref="#f"`);

    await copy(el);

    expect(writeText).toHaveBeenCalledWith(" v ");
  });

  it("copies another element's trimmed text through target-ref", async () => {
    const writeText = stubClipboard();
    document.body.innerHTML = `<pre id="snippet"> npm i @excom/nucleus-kit\n</pre>`;
    const el = mount(`target-ref="#snippet"`, "own text");

    await copy(el);

    expect(writeText).toHaveBeenCalledWith("npm i @excom/nucleus-kit");
  });

  it("fails when target-ref matches nothing: no write, error, one log", async () => {
    const writeText = stubClipboard();
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const el = mount(`target-ref="#nope"`, "own text");
    const error = vi.fn();
    el.parentElement!.addEventListener("clipboard-copy-error", error);

    await copy(el);

    expect(writeText).not.toHaveBeenCalled();
    expect(el.hasAttribute("is-error")).toBe(true);
    expect(el.hasAttribute("did-copy")).toBe(false);
    expect(error).toHaveBeenCalledTimes(1);
    expect(error.mock.calls[0][0].detail.error).toBeInstanceOf(Error);
    expect(log).toHaveBeenCalledTimes(1);
  });

  it("keeps did-copy as real time passes and after a second success", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    stubClipboard();
    const el = mount("", "x");

    invokeCommand(el, "--copy", document.createElement("button"));
    await settle();
    expect(el.hasAttribute("did-copy")).toBe(true);

    vi.advanceTimersByTime(3_600_000);
    expect(el.hasAttribute("did-copy")).toBe(true);

    invokeCommand(el, "--copy", document.createElement("button"));
    await settle();
    vi.advanceTimersByTime(3_600_000);
    expect(el.hasAttribute("did-copy")).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("clears did-copy on a failed copy and restores it on the next success", async () => {
    const writeText = stubClipboard();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const el = mount("", "x");

    await copy(el);
    expect(el.hasAttribute("did-copy")).toBe(true);

    writeText.mockRejectedValueOnce(new Error("denied"));
    await copy(el);
    expect(el.hasAttribute("did-copy")).toBe(false);
    expect(el.hasAttribute("is-error")).toBe(true);

    await copy(el);
    expect(el.hasAttribute("did-copy")).toBe(true);
    expect(el.hasAttribute("is-error")).toBe(false);
  });

  it("sets is-error, fires error and logs when the write is refused", async () => {
    const refusal = new Error("denied");
    stubClipboard(refusal);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const el = mount("", "x");
    const success = vi.fn();
    const error = vi.fn();
    el.parentElement!.addEventListener("clipboard-copy-success", success);
    el.parentElement!.addEventListener("clipboard-copy-error", error);

    await copy(el);

    expect(el.hasAttribute("is-error")).toBe(true);
    expect(el.hasAttribute("did-copy")).toBe(false);
    expect(success).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledTimes(1);
    expect(error.mock.calls[0][0].detail.error).toBe(refusal);
    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0].join(" ")).toContain("clipboard-copy");
  });

  it("treats a missing clipboard as an error, then recovers", async () => {
    removeClipboard();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const el = mount("", "x");
    const error = vi.fn();
    el.parentElement!.addEventListener("clipboard-copy-error", error);

    await copy(el);
    expect(el.hasAttribute("is-error")).toBe(true);
    expect(error).toHaveBeenCalledTimes(1);

    const writeText = stubClipboard();
    await copy(el);
    expect(writeText).toHaveBeenCalledWith("x");
    expect(el.hasAttribute("is-error")).toBe(false);
    expect(el.hasAttribute("did-copy")).toBe(true);
  });

  it("does not copy on its own click", async () => {
    const writeText = stubClipboard();
    const el = mount("", "Copy");

    el.click();
    await wait(0);

    expect(writeText).not.toHaveBeenCalled();
  });

  it("copies from a native <button command> through the shim", async () => {
    const writeText = stubClipboard();
    document.body.innerHTML = `<button command="--copy" commandfor="c">Copy</button><clipboard-copy id="c">via button</clipboard-copy>`;

    document.querySelector("button")!.click();
    await wait(0);

    expect(writeText).toHaveBeenCalledWith("via button");
  });
});
