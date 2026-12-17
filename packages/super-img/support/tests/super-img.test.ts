import { KitLogger } from "@excom/kit-logger";
import { invokeCommand } from "@excom/neutron";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  fixture,
  it,
  vi,
} from "@excom/nucleus-test";
import "../../index";
import { fail, load, pick, settle, stub } from "./fake-image";

const IMG = `<img src="/a.jpg" alt="">`;
const STATES = ["is-loading", "is-success", "is-error", "did-load", "is-previewing"];

const mount = (attrs = "", children = IMG) =>
  fixture<HTMLSuperImgElement>(`<super-img ${attrs}>${children}</super-img>`);

const states = (el: Element) => STATES.filter((name) => el.hasAttribute(name));

const primary = (el: Element) =>
  el.querySelector<HTMLImageElement>(":scope > img:not([slot]), :scope > picture > img")!;

/** `type` → number of times fired at `el`. */
const record = (el: Element) => {
  const seen: Record<string, number> = {};
  ["loading", "success", "error"].forEach((type) =>
    el.addEventListener(`super-img-${type}`, () => {
      seen[type] = (seen[type] ?? 0) + 1;
    })
  );
  return seen;
};

describe("super-img", () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] }));
  afterEach(() => {
    document.body.innerHTML = "";
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe("load", () => {
    it("is loading, then success after decode, with provision and ratio", async () => {
      const el = mount();
      const img = primary(el);
      const seen = record(el);
      expect(states(el)).toEqual(["is-loading"]);

      const decode = vi.spyOn(img, "decode");
      load(img, 320, 200);
      expect(decode).toHaveBeenCalledTimes(1);
      expect(states(el)).toEqual(["is-loading"]);
      await settle();
      expect(states(el)).toEqual(["is-success", "did-load"]);
      expect(el.provision).toEqual({
        currentSrc: img.currentSrc,
        naturalWidth: 320,
        naturalHeight: 200,
      });
      expect(el.style.getPropertyValue("--super-img-ratio")).toBe("1.6");
      expect(seen).toEqual({ success: 1 });
    });

    it("emits super-img-loading on connect", async () => {
      const host = document.createElement("div");
      document.body.append(host);
      const seen: string[] = [];
      host.addEventListener("super-img-loading", (e) => seen.push(e.type));
      host.innerHTML = `<super-img>${IMG}</super-img>`;
      await settle();
      expect(seen).toEqual(["super-img-loading"]);
    });

    it("waits for the decode; a rejected decode still counts as loaded", async () => {
      const el = mount();
      const img = primary(el);
      const decoding = Promise.withResolvers<void>();
      vi.spyOn(img, "decode").mockReturnValue(decoding.promise);
      load(img);
      await settle();
      expect(states(el)).toEqual(["is-loading"]);
      decoding.reject(new Error("EncodingError"));
      await settle();
      expect(states(el)).toEqual(["is-success", "did-load"]);
    });

    it("drops a decode superseded by a newer source", async () => {
      const el = mount();
      const img = primary(el);
      const decoding = Promise.withResolvers<void>();
      vi.spyOn(img, "decode").mockReturnValue(decoding.promise);
      load(img);
      stub(img, false);
      img.setAttribute("src", "/b.jpg");
      await settle();
      decoding.resolve();
      await settle();
      expect(states(el)).toEqual(["is-loading"]);
    });

    it("an image complete before upgrade succeeds at once, no decode wait", () => {
      const host = document.createElement("div");
      host.innerHTML = IMG;
      const img = host.querySelector("img")!;
      stub(img, true, 100, 50);
      const decode = vi.spyOn(img, "decode");
      const el = document.createElement("super-img");
      const seen = record(el);
      el.append(img);
      document.body.append(el);
      expect(states(el)).toEqual(["is-success", "did-load"]);
      expect(decode).not.toHaveBeenCalled();
      expect(seen).toEqual({ success: 1 });
    });

    it("an image broken before upgrade: a rejected decode takes the error path", async () => {
      const el = document.createElement("super-img");
      el.innerHTML = IMG;
      const img = el.querySelector("img")!;
      stub(img, true);
      vi.spyOn(img, "decode").mockRejectedValue(new Error("EncodingError"));
      const seen = record(el);
      document.body.append(el);
      await settle();
      expect(states(el)).toEqual(["is-error"]);
      expect(el.provision).toEqual({ currentSrc: "http://localhost:3000/a.jpg", attempts: 1 });
      expect(seen).toEqual({ loading: 1, error: 1 });
    });

    it("an SVG without intrinsic size, loaded before upgrade, succeeds once decoded", async () => {
      const el = document.createElement("super-img");
      el.innerHTML = `<img src="/logo.svg" alt="">`;
      const img = el.querySelector("img")!;
      stub(img, true); // naturalWidth 0 in Firefox / Safari
      const decode = vi.spyOn(img, "decode");
      document.body.append(el);
      await settle();
      expect(decode).toHaveBeenCalledTimes(1);
      expect(states(el)).toEqual(["is-success", "did-load"]);
    });

    it("an <img> with no source yet waits, loading", () => {
      const el = document.createElement("super-img");
      el.innerHTML = `<img alt="">`;
      stub(el.querySelector("img")!, true);
      document.body.append(el);
      expect(states(el)).toEqual(["is-loading"]);
    });

    it("ignores the duplicate load of an image already reported", async () => {
      const el = mount();
      const seen = record(el);
      load(primary(el));
      await settle();
      load(primary(el));
      await settle();
      expect(seen).toEqual({ success: 1 });
    });

    it("skips a leading non-image child to track the first unslotted <img>", async () => {
      const el = mount("", `<figcaption>Caption</figcaption>${IMG}`);
      const img = primary(el);
      expect(states(el)).toEqual(["is-loading"]);
      load(img);
      await settle();
      expect(states(el)).toEqual(["is-success", "did-load"]);
    });

    it("warns once, a task after connect, without an image child, and sets no state", () => {
      const warn = vi.spyOn(KitLogger, "warn").mockImplementation(() => {});
      const el = mount("", `<p>Not an image</p><img slot="fallback" alt="">`);
      expect(warn).not.toHaveBeenCalled();
      vi.advanceTimersByTime(0);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(states(el)).toEqual([]);
    });

    it("does not warn when the image arrives after connect (parser not there yet)", async () => {
      const warn = vi.spyOn(KitLogger, "warn").mockImplementation(() => {});
      const el = document.createElement("super-img");
      document.body.append(el);
      el.innerHTML = IMG;
      await settle();
      vi.advanceTimersByTime(0);
      expect(warn).not.toHaveBeenCalled();
      expect(states(el)).toEqual(["is-loading"]);
    });

    it("a removed image clears the provision and the ratio", async () => {
      const el = mount();
      load(primary(el));
      await settle();
      expect(el.style.getPropertyValue("--super-img-ratio")).toBe("1.6");
      primary(el).remove();
      await settle();
      expect(el.provision).toBeNull();
      expect(el.style.getPropertyValue("--super-img-ratio")).toBe("");
    });
  });

  describe("retry", () => {
    it("re-assigns the source after each delay, then errors", async () => {
      const el = mount(`retry-count="2" retry-delay-ms="500"`);
      const img = primary(el);
      const write = vi.spyOn(img, "setAttribute");
      const seen = record(el);

      fail(img);
      expect(states(el)).toEqual(["is-loading"]);
      vi.advanceTimersByTime(499);
      expect(write).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      expect(write).toHaveBeenCalledExactlyOnceWith("src", "/a.jpg");
      await settle(); // the same-value write is not an author change

      fail(img);
      vi.advanceTimersByTime(500);
      await settle();
      expect(write).toHaveBeenCalledTimes(2);
      expect(states(el)).toEqual(["is-loading"]);

      fail(img);
      expect(states(el)).toEqual(["is-error"]);
      expect(el.provision).toEqual({ currentSrc: img.currentSrc, attempts: 3 });
      expect(seen).toEqual({ error: 1 });
      vi.advanceTimersByTime(5000);
      expect(write).toHaveBeenCalledTimes(2);
    });

    it("defaults to no retry and a 1000ms delay", () => {
      const el = mount();
      fail(primary(el));
      expect(states(el)).toEqual(["is-error"]);

      const retrying = mount(`retry-count="1"`);
      const write = vi.spyOn(primary(retrying), "setAttribute");
      fail(primary(retrying));
      vi.advanceTimersByTime(999);
      expect(write).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      expect(write).toHaveBeenCalledTimes(1);
    });

    it("re-assigns `srcset` when there is no `src`", () => {
      const el = mount(`retry-count="1"`, `<img srcset="/a.jpg 1x, /a@2x.jpg 2x" alt="">`);
      const write = vi.spyOn(primary(el), "setAttribute");
      fail(primary(el));
      vi.advanceTimersByTime(1000);
      expect(write).toHaveBeenCalledExactlyOnceWith("srcset", "/a.jpg 1x, /a@2x.jpg 2x");
    });

    it("an author source change mid-retry cancels the retry and restores the count", async () => {
      const el = mount(`retry-count="1"`);
      const img = primary(el);
      const seen = record(el);
      fail(img);
      img.setAttribute("src", "/b.jpg");
      const write = vi.spyOn(img, "setAttribute");
      await settle();
      expect(seen).toEqual({ loading: 1 });
      vi.advanceTimersByTime(5000);
      expect(write).not.toHaveBeenCalled();

      fail(img); // the new source gets its own retry
      expect(states(el)).toEqual(["is-loading"]);
      vi.advanceTimersByTime(1000);
      expect(write).toHaveBeenCalledExactlyOnceWith("src", "/b.jpg");
    });

    it("--reload cancels a pending retry", async () => {
      const el = mount(`retry-count="1"`);
      const img = primary(el);
      fail(img);
      const write = vi.spyOn(img, "setAttribute");
      invokeCommand(el, "--reload");
      await settle();
      expect(write).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(5000);
      expect(write).toHaveBeenCalledTimes(1);
    });

    it("--reload drops a pending decode", async () => {
      const el = mount();
      const img = primary(el);
      const decoding = Promise.withResolvers<void>();
      vi.spyOn(img, "decode").mockReturnValue(decoding.promise);
      load(img);
      invokeCommand(el, "--reload");
      await settle();
      stub(img, false); // the new request is pending
      decoding.resolve();
      await settle();
      vi.advanceTimersByTime(0);
      await settle();
      expect(states(el)).toEqual(["is-loading"]);
    });

    it("an error drops a pending decode", async () => {
      const el = mount();
      const img = primary(el);
      const decoding = Promise.withResolvers<void>();
      vi.spyOn(img, "decode").mockReturnValue(decoding.promise);
      load(img);
      fail(img);
      decoding.resolve();
      await settle();
      expect(states(el)).toEqual(["is-error"]);
    });

    it("--reload of an image the browser serves at once succeeds without `load`", async () => {
      const el = mount();
      const img = primary(el);
      load(img);
      await settle();
      invokeCommand(el, "--reload");
      await settle();
      expect(states(el)).toEqual(["is-loading", "did-load"]);
      vi.advanceTimersByTime(0);
      await settle();
      expect(states(el)).toEqual(["is-success", "did-load"]);
    });

    it("removes the ratio on error", async () => {
      const el = mount();
      load(primary(el));
      await settle();
      primary(el).setAttribute("src", "/b.jpg");
      await settle();
      fail(primary(el));
      expect(el.style.getPropertyValue("--super-img-ratio")).toBe("");
      expect(states(el)).toEqual(["is-error"]);
    });
  });

  describe("sources", () => {
    const PICTURE = `<picture><source srcset="/a.avif" type="image/avif" media="(min-width: 600px)"><img src="/a.jpg" alt=""></picture>`;

    it("tracks a <picture>'s <img> and its <source> attributes", async () => {
      const el = mount("", PICTURE);
      const img = primary(el);
      load(img);
      await settle();
      expect(states(el)).toEqual(["is-success", "did-load"]);

      const seen = record(el);
      const source = el.querySelector("source")!;
      for (const [name, value] of [
        ["srcset", "/b.avif"],
        ["sizes", "50vw"],
        ["media", "(min-width: 900px)"],
        ["type", "image/webp"],
      ]) {
        stub(img, false);
        source.setAttribute(name, value);
        await settle();
        expect(states(el)).toEqual(["is-loading", "did-load"]);
        load(img, 10, 10);
        await settle();
      }
      expect(seen).toEqual({ loading: 4, success: 4 });

      source.setAttribute("media", "(min-width: 900px)"); // same value
      await settle();
      expect(seen.loading).toBe(4);
    });

    it("a <source> added to / removed from the <picture> restarts loading", async () => {
      const el = mount("", PICTURE);
      const seen = record(el);
      const picture = el.querySelector("picture")!;
      picture.prepend(document.createElement("source"));
      await settle();
      picture.querySelector("source")!.remove();
      await settle();
      expect(seen).toEqual({ loading: 2 });
    });

    it("a <picture> whose <img> has no src is broken, not empty, once complete", async () => {
      const el = document.createElement("super-img");
      el.innerHTML = `<picture><source srcset="/a.avif"><img alt=""></picture>`;
      const img = el.querySelector("img")!;
      stub(img, true);
      vi.spyOn(img, "decode").mockRejectedValue(new Error("EncodingError"));
      document.body.append(el);
      await settle();
      expect(states(el)).toEqual(["is-error"]);
    });

    it("retries / reloads a <picture> without img src through its first <source srcset>", async () => {
      const el = mount(`retry-count="1"`, `<picture><source srcset="/a.avif" type="image/avif"><source srcset="/a.webp"><img alt=""></picture>`);
      const [first, second] = el.querySelectorAll("source");
      const write = vi.spyOn(first, "setAttribute");
      const other = vi.spyOn(second, "setAttribute");
      const seen = record(el);
      fail(primary(el));
      vi.advanceTimersByTime(1000);
      await settle();
      expect(write).toHaveBeenCalledExactlyOnceWith("srcset", "/a.avif");
      expect(seen).toEqual({}); // a same-value write, not a change
      fail(primary(el));
      invokeCommand(el, "--reload");
      await settle();
      expect(write).toHaveBeenCalledTimes(2);
      expect(other).not.toHaveBeenCalled();
    });

    it("a source change that picks the image already shown succeeds without `load`", async () => {
      const el = mount("", `<img src="/a.jpg" srcset="/a.jpg 1x" alt="">`);
      const img = primary(el);
      load(img);
      await settle();
      const seen = record(el);
      img.setAttribute("srcset", "/a.jpg 1x, /a@2x.jpg 2x"); // still 1x on this screen
      await settle();
      expect(states(el)).toEqual(["is-loading", "did-load"]);
      vi.advanceTimersByTime(0);
      await settle();
      expect(states(el)).toEqual(["is-success", "did-load"]);
      expect(seen).toEqual({ loading: 1, success: 1 });
    });

    it("a source change still requesting is left to `load` / `error`", async () => {
      const el = mount();
      const img = primary(el);
      load(img);
      await settle();
      stub(img, false);
      img.setAttribute("src", "/b.jpg");
      await settle();
      vi.advanceTimersByTime(0);
      await settle();
      expect(states(el)).toEqual(["is-loading", "did-load"]);
    });

    it("--reload does nothing without a source to re-assign", async () => {
      const el = mount("", `<img alt="">`);
      const write = vi.spyOn(primary(el), "setAttribute");
      invokeCommand(el, "--reload");
      await settle();
      expect(write).not.toHaveBeenCalled();
    });

    it("an image without intrinsic size gets no ratio", async () => {
      const el = mount();
      load(primary(el), 100, 0);
      await settle();
      expect(states(el)).toEqual(["is-success", "did-load"]);
      expect(el.style.getPropertyValue("--super-img-ratio")).toBe("");
    });

    it("an <img>'s src / srcset / sizes change restarts loading", async () => {
      const el = mount();
      const img = primary(el);
      const seen = record(el);
      for (const [name, value] of [
        ["src", "/b.jpg"],
        ["srcset", "/b.jpg 2x"],
        ["sizes", "50vw"],
      ]) {
        img.setAttribute(name, value);
        await settle();
      }
      expect(seen).toEqual({ loading: 3 });
      img.setAttribute("alt", "changed");
      await settle();
      expect(seen).toEqual({ loading: 3 });
    });

    it("a replaced image node is tracked; one already complete succeeds", async () => {
      const el = mount();
      const next = document.createElement("img");
      next.src = "/b.jpg";
      stub(next, true, 40, 20);
      primary(el).replaceWith(next);
      await settle();
      expect(states(el)).toEqual(["is-success", "did-load"]);
      expect(el.provision).toMatchObject({ naturalWidth: 40 });
    });

    it("ignores load / error of helpers and nested super-imgs", async () => {
      const el = mount(
        "",
        `${IMG}<img slot="placeholder" alt=""><img slot="fallback" alt=""><img slot="preview" alt=""><super-img slot="x"><img src="/n.jpg" alt=""></super-img>`
      );
      el.querySelectorAll("[slot]").forEach((node) => {
        node.dispatchEvent(new Event("load"));
        node.dispatchEvent(new Event("error"));
      });
      fail(el.querySelector<HTMLImageElement>("super-img super-img img")!);
      await settle();
      expect(states(el)).toEqual(["is-loading"]);
    });
  });

  describe("preview", () => {
    const PREVIEW = `${IMG}<img slot="preview" alt="">`;
    const photo = new File(["x"], "photo.png", { type: "image/png" });
    const urls = () => {
      let n = 0;
      return {
        create: vi.spyOn(URL, "createObjectURL").mockImplementation(() => `blob:${++n}`),
        revoke: vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {}),
      };
    };
    const setup = (attrs = `file-ref="#pick"`, children = PREVIEW) => {
      const el = mount(attrs, children);
      // after the element: resolved when it changes
      el.insertAdjacentHTML("afterend", `<form><input id="pick" type="file"></form>`);
      const input = document.querySelector<HTMLInputElement>("#pick")!;
      const outlet = el.querySelector<HTMLImageElement>('[slot="preview"]')!;
      return { el, input, outlet };
    };

    it("shows the picked image, replaces it, clears it", () => {
      const { create, revoke } = urls();
      const { el, input, outlet } = setup();
      pick(input, [photo]);
      expect(create).toHaveBeenCalledExactlyOnceWith(photo);
      expect(outlet.getAttribute("src")).toBe("blob:1");
      expect(states(el)).toContain("is-previewing");

      pick(input, [photo]);
      expect(revoke).toHaveBeenCalledExactlyOnceWith("blob:1");
      expect(outlet.getAttribute("src")).toBe("blob:2");

      pick(input, []);
      expect(revoke).toHaveBeenLastCalledWith("blob:2");
      expect(outlet.hasAttribute("src")).toBe(false);
      expect(states(el)).not.toContain("is-previewing");
    });

    it("a file that is not an image clears the preview", () => {
      const { create, revoke } = urls();
      const { el, input, outlet } = setup();
      pick(input, [photo]);
      pick(input, [new File(["x"], "notes.txt", { type: "text/plain" })]);
      expect(create).toHaveBeenCalledTimes(1);
      expect(revoke).toHaveBeenCalledWith("blob:1");
      expect(outlet.hasAttribute("src")).toBe(false);
      expect(states(el)).not.toContain("is-previewing");
    });

    it("a form reset clears it", () => {
      const { revoke } = urls();
      const { el, input, outlet } = setup();
      pick(input, [photo]);
      Object.defineProperty(input, "files", { configurable: true, value: [] });
      input.form!.dispatchEvent(new Event("reset", { bubbles: true }));
      expect(states(el)).toContain("is-previewing"); // fields reset after the event
      vi.advanceTimersByTime(0);
      expect(revoke).toHaveBeenCalledWith("blob:1");
      expect(outlet.hasAttribute("src")).toBe(false);
      expect(states(el)).not.toContain("is-previewing");
    });

    it("an invalid `file-ref` warns once per value and never throws", () => {
      urls();
      const warn = vi.spyOn(KitLogger, "warn").mockImplementation(() => {});
      const { el, input } = setup(`file-ref="#pick["`);
      // like browsers, every query of an invalid selector throws
      vi.spyOn(document, "querySelector").mockImplementation(() => {
        throw new DOMException("invalid selector", "SyntaxError");
      });
      expect(() => pick(input, [photo])).not.toThrow();
      pick(input, [photo]);
      expect(warn).toHaveBeenCalledTimes(1);
      el.setAttribute("file-ref", "::nope(");
      pick(input, [photo]);
      expect(warn).toHaveBeenCalledTimes(2);
      expect(states(el)).not.toContain("is-previewing");
    });

    it("a reset that lands after the element is removed does nothing", async () => {
      const { create } = urls();
      const { el, input } = setup();
      input.form!.dispatchEvent(new Event("reset", { bubbles: true }));
      el.parentElement!.remove(); // the input still resolves in the removed tree
      await settle();
      Object.defineProperty(input, "files", { configurable: true, value: [photo] });
      vi.advanceTimersByTime(0);
      expect(create).not.toHaveBeenCalled();
    });

    it("warns without an outlet and sets no state", () => {
      urls();
      const warn = vi.spyOn(KitLogger, "warn").mockImplementation(() => {});
      const { el, input } = setup(`file-ref="#pick"`, IMG);
      pick(input, [photo]);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(states(el)).not.toContain("is-previewing");
    });

    it("follows `file-ref`, and ignores other inputs", () => {
      urls();
      const { el, input, outlet } = setup();
      document.body.insertAdjacentHTML("beforeend", `<input id="other" type="file">`);
      const other = document.querySelector<HTMLInputElement>("#other")!;
      pick(other, [photo]);
      expect(outlet.hasAttribute("src")).toBe(false);

      el.setAttribute("file-ref", "#other");
      pick(input, [photo]);
      expect(outlet.hasAttribute("src")).toBe(false);
      pick(other, [photo]);
      expect(outlet.getAttribute("src")).toBe("blob:1");

      const bound = getEventListeners(document).change?.length ?? 0;
      el.removeAttribute("file-ref");
      expect(document).toContainListeners({ change: bound - 1, reset: bound - 1 });
      pick(other, []);
      expect(outlet.getAttribute("src")).toBe("blob:1");
    });
  });

  describe("lifecycle", () => {
    it("a move fires nothing and keeps a pending decode", async () => {
      const el = mount();
      const img = primary(el);
      const decoding = Promise.withResolvers<void>();
      vi.spyOn(img, "decode").mockReturnValue(decoding.promise);
      load(img);
      const seen = record(el);
      document.body.append(el); // move
      await settle();
      vi.advanceTimersByTime(0);
      expect(seen).toEqual({});
      expect(states(el)).toEqual(["is-loading"]);
      decoding.resolve();
      await settle();
      expect(seen).toEqual({ success: 1 });
    });

    it("image events after a real removal change nothing", async () => {
      const el = mount();
      const img = primary(el);
      el.remove();
      await settle();
      fail(img);
      load(img);
      await settle();
      expect(states(el)).toEqual(["is-loading"]);
    });

    it("a real removal unbinds `file-ref` from its root; a reconnect binds the new one", async () => {
      vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:1");
      const el = mount(`file-ref="#pick"`, `${IMG}<img slot="preview" alt="">`);
      const bound = getEventListeners(document).change?.length ?? 0;
      el.remove();
      await settle();
      expect(document).toContainListeners({ change: bound - 1, reset: bound - 1 });

      const host = document.createElement("div");
      document.body.append(host);
      const shadow = host.attachShadow({ mode: "open" });
      shadow.innerHTML = `<input id="pick" type="file">`;
      shadow.prepend(el);
      expect(document).toContainListeners({ change: bound - 1 });
      pick(shadow.querySelector("input")!, [new File(["x"], "a.png", { type: "image/png" })]);
      expect(el.hasAttribute("is-previewing")).toBe(true);
    });

    it("a move keeps the retry and the observer", async () => {
      const el = mount(`retry-count="1"`);
      const img = primary(el);
      const write = vi.spyOn(img, "setAttribute");
      fail(img);
      const other = document.createElement("section");
      document.body.append(other);
      other.append(el);
      await settle();
      vi.advanceTimersByTime(1000);
      expect(write).toHaveBeenCalledTimes(1);

      const seen = record(el);
      write.mockRestore();
      img.setAttribute("src", "/b.jpg");
      await settle();
      expect(seen).toEqual({ loading: 1 });
    });

    it("a real removal cancels the retry, stops observing and revokes the preview", async () => {
      const { revoke } = {
        revoke: vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {}),
      };
      vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:1");
      const el = mount(`retry-count="1" file-ref="#pick"`, `${IMG}<img slot="preview" alt="">`);
      el.insertAdjacentHTML("afterend", `<input id="pick" type="file">`);
      const input = document.querySelector<HTMLInputElement>("#pick")!;
      Object.defineProperty(input, "files", { value: [new File(["x"], "a.png", { type: "image/png" })] });
      input.dispatchEvent(new Event("change", { bubbles: true }));

      const img = primary(el);
      const write = vi.spyOn(img, "setAttribute");
      fail(img);
      el.remove();
      await settle();
      expect(revoke).toHaveBeenCalledWith("blob:1");
      expect(el.hasAttribute("is-previewing")).toBe(false);
      vi.advanceTimersByTime(5000);
      expect(write).not.toHaveBeenCalled();

      const seen = record(el);
      write.mockRestore();
      img.setAttribute("src", "/b.jpg");
      await settle();
      expect(seen).toEqual({});

      document.body.append(el); // a real reconnect restarts
      expect(states(el)).toEqual(["is-loading"]);
    });

    it("--reload requests the image again with fresh retries", async () => {
      const el = mount(`retry-count="1"`);
      const img = primary(el);
      fail(img);
      vi.advanceTimersByTime(1000);
      fail(img);
      expect(states(el)).toEqual(["is-error"]);

      const write = vi.spyOn(img, "setAttribute");
      const seen = record(el);
      invokeCommand(el, "--reload");
      await settle();
      expect(write).toHaveBeenCalledExactlyOnceWith("src", "/a.jpg");
      expect(states(el)).toEqual(["is-loading"]);
      expect(seen).toEqual({ loading: 1 });

      fail(img); // the retry is back
      expect(states(el)).toEqual(["is-loading"]);
      load(img);
      await settle();
      expect(states(el)).toEqual(["is-success", "did-load"]);
    });
  });

  describe("API", () => {
    it("gives every attribute a dash and drops the old options", () => {
      const props = (customElements.get("super-img") as any).getConfig().props;
      const attrs = Object.values(props as Record<string, { attr: string | false }>)
        .map(({ attr }) => attr)
        .filter(Boolean);
      expect(attrs.filter((attr) => !(attr as string).includes("-"))).toEqual([]);
      expect(attrs).toEqual(
        expect.arrayContaining(["retry-count", "retry-delay-ms", "file-ref", "is-previewing"])
      );
      for (const old of ["imgSrc", "fallbackSrc", "imgElement"]) expect(props).not.toHaveProperty(old);
    });

    it("never writes to the image outside a retry", async () => {
      const el = mount("", `${IMG}<img slot="placeholder" src="/t.jpg" alt="">`);
      const before = el.innerHTML;
      load(primary(el));
      await settle();
      expect(el.innerHTML).toBe(before);
    });
  });
});
