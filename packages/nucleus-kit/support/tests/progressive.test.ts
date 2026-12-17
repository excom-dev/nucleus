/**
 * The progressive entry: nothing registered up front, each package imported
 * the first time one of its tags appears in the document.
 */
import * as progressive from "../../nucleus-kit.progressive";
import pkg from "../../package.json";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  wait,
} from "@excom/nucleus-test";

const { loadElement, observeElements, PROGRESSIVE_TAGS } = progressive;

const settle = async () => {
  await wait(0);
  await wait(0);
};

describe("nucleus-kit progressive entry", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("exports a frozen surface: no loader table to patch", () => {
    expect(Object.keys(progressive).sort()).toEqual([
      "KitLogger",
      "PROGRESSIVE_TAGS",
      "elementsReady",
      "idleLoadElements",
      "loadElement",
      "observeElements",
    ]);
    expect(Object.isFrozen(PROGRESSIVE_TAGS)).toBe(true);
  });

  it("defines every tag it maps", async () => {
    await Promise.all(PROGRESSIVE_TAGS.map((tag) => loadElement(tag)));
    for (const tag of PROGRESSIVE_TAGS) {
      expect(customElements.get(tag), tag).toBeDefined();
    }
  });

  it("loads a package once on demand; a family is one import", async () => {
    const first = loadElement("content-drawer");
    expect(loadElement("content-drawer")).toBe(first);
    await first;
    expect(customElements.get("content-drawer")).toBeDefined();
    expect(loadElement("content-tabs-header")).toBe(loadElement("content-tabs"));
    expect(loadElement("spa-a")).toBe(loadElement("spa-route"));
    expect(loadElement("not-a-kit-tag")).toBeUndefined();
    expect(loadElement("toString")).toBeUndefined();
  });

  it("loads elements inserted into the document, including nested ones", async () => {
    document.body.innerHTML = `<div>text <section><super-form></super-form></section></div>`;
    document.body.appendChild(document.createTextNode("loose text"));
    await settle();
    await loadElement("super-form");
    expect(customElements.get("super-form")).toBeDefined();

    const el = document.createElement("dialog-anchor");
    document.body.appendChild(el);
    await settle();
    await loadElement("dialog-anchor");
    expect(customElements.get("dialog-anchor")).toBeDefined();
  });

  it("resolves elementsReady", async () => {
    await expect(progressive.elementsReady).resolves.toBeUndefined();
  });
});

type Entry = typeof import("../../nucleus-kit.progressive");
type Import = ReturnType<typeof vi.fn<() => Promise<unknown>>>;

/** The `@excom/*` dependencies that define elements, as the entry imports them. */
const NOT_ELEMENTS = ["kit-logger", "kit-utils", "neutron", "quark", "valence"];
const PACKAGES = Object.keys(pkg.dependencies)
  .map((name) => name.replace("@excom/", ""))
  .filter((name) => !NOT_ELEMENTS.includes(name));

/** Packages that define more than their own name (the entry's table, kept short on purpose). */
const FAMILIES: Record<string, string[]> = {
  "content-carousel": ["content-carousel", "content-carousel-slide"],
  "content-tabs": ["content-tabs", "content-tabs-body", "content-tabs-header"],
  "data-table": ["data-table", "data-th"],
  "spa-route": ["spa-a", "spa-manager", "spa-route"],
};

/** What importing package `name` does: define its tags (in the test's registry). */
const defineTags = (name: string) =>
  (FAMILIES[name] ?? [name]).forEach((tag) => customElements.define(tag, class extends HTMLElement {}));

/** A registry per test: a tag the real packages defined does not count, a second define throws. */
const freshRegistry = () => {
  const classes = new Map<string, CustomElementConstructor>();
  vi.stubGlobal("customElements", {
    get: (tag: string) => classes.get(tag),
    define: (tag: string, element: CustomElementConstructor) => {
      if (classes.has(tag)) throw new DOMException(`<${tag}> defined twice`, "NotSupportedError");
      classes.set(tag, element);
    },
  });
};

const observers: MutationObserver[] = [];

/**
 * A fresh entry (re-reads the opt-in at import) with every element package
 * mocked, so nothing is really fetched. `imports(name)` is the spy behind
 * `import("@excom/<name>")` (by default it defines the tags; a rejection is
 * wrapped by Vitest), set up in `before` for the startup scan; `loaded()`
 * lists the packages imported.
 */
const freshEntry = async (before?: (imports: (name: string) => Import) => void) => {
  vi.resetModules();
  freshRegistry();
  const spies = new Map<string, Import>(
    PACKAGES.map((name) => [name, vi.fn<() => Promise<unknown>>(() => (defineTags(name), {}) as never)])
  );
  const imports = (name: string) => spies.get(name)!;
  for (const [name, spy] of spies) vi.doMock(`@excom/${name}`, spy);
  before?.(imports);
  // an entry watches `document` for good: collect its observer for `cleanUp`
  const observe = MutationObserver.prototype.observe;
  vi.spyOn(MutationObserver.prototype, "observe").mockImplementation(function (this: MutationObserver, ...args) {
    observers.push(this);
    return observe.apply(this, args);
  });
  const entry: Entry = await import("../../nucleus-kit.progressive");
  return {
    entry,
    imports,
    loaded: () => PACKAGES.filter((name) => imports(name).mock.calls.length > 0),
  };
};

/** Shared by the mocked suites. */
const cleanUp = () => {
  observers.splice(0).forEach((observer) => observer.disconnect());
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  PACKAGES.forEach((name) => vi.doUnmock(`@excom/${name}`));
  document.head.querySelectorAll("meta[name=nucleus-kit-idle]").forEach((meta) => meta.remove());
  document.documentElement.removeAttribute("nucleus-kit-error");
  document.body.innerHTML = "";
};

describe("nucleus-kit progressive entry: failures", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(cleanUp);

  it("retries a failed import after 1 s and 3 s, then reports it", async () => {
    const { entry, imports } = await freshEntry();
    imports("content-tabs").mockRejectedValue(new Error("offline"));
    const errors: CustomEvent[] = [];
    window.addEventListener("nucleus-kit-error", (event) => errors.push(event as CustomEvent), { once: true });

    const loading = entry.loadElement("content-tabs-body")!;
    const failure = loading.catch((error) => error);
    await vi.advanceTimersByTimeAsync(999);
    expect(imports("content-tabs")).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(imports("content-tabs")).toHaveBeenCalledTimes(2);
    expect(errors).toEqual([]);
    await vi.advanceTimersByTimeAsync(3000);
    const error = await failure;
    expect(error).toBeInstanceOf(Error);
    expect(imports("content-tabs")).toHaveBeenCalledTimes(3);

    expect(console.error).toHaveBeenCalledWith("[nucleus-kit] failed to load <content-tabs-body>", error);
    expect(errors).toHaveLength(1);
    expect(errors[0].target).toBe(document.documentElement);
    expect(errors[0].detail).toEqual({ tag: "content-tabs-body", error });
    // every tag of the package, so `[nucleus-kit-error~="content-tabs"]` matches
    expect(document.documentElement.getAttribute("nucleus-kit-error")).toBe(
      "content-tabs content-tabs-body content-tabs-header"
    );
  });

  it("succeeds on a retry without reporting anything", async () => {
    const { entry, imports } = await freshEntry();
    imports("super-form").mockRejectedValueOnce(new Error("blip"));
    const loading = entry.loadElement("super-form")!;
    await vi.advanceTimersByTimeAsync(1000);
    await expect(loading).resolves.toBeUndefined();
    expect(console.error).not.toHaveBeenCalled();
    expect(document.documentElement.hasAttribute("nucleus-kit-error")).toBe(false);
  });

  it("retries an element already on the page, without an unhandled rejection", async () => {
    const unhandled = vi.fn();
    process.on("unhandledRejection", unhandled);
    const { imports } = await freshEntry();
    imports("data-table").mockRejectedValue(new Error("offline"));
    document.body.innerHTML = `<data-table></data-table>`;
    await vi.advanceTimersByTimeAsync(4000);
    expect(imports("data-table")).toHaveBeenCalledTimes(3);
    await vi.advanceTimersByTimeAsync(0);
    process.off("unhandledRejection", unhandled);
    expect(unhandled).not.toHaveBeenCalled();
  });

  it("tries again on the next sighting and clears the error once loaded", async () => {
    const { entry, imports } = await freshEntry();
    imports("data-table").mockRejectedValueOnce(new Error("a")).mockRejectedValueOnce(new Error("b")).mockRejectedValueOnce(new Error("c"));
    document.body.innerHTML = `<data-table></data-table>`;
    await vi.advanceTimersByTimeAsync(4000);
    expect(document.documentElement.getAttribute("nucleus-kit-error")).toBe("data-table data-th");

    document.body.insertAdjacentHTML("beforeend", `<data-th></data-th>`);
    await vi.advanceTimersByTimeAsync(0);
    expect(imports("data-table")).toHaveBeenCalledTimes(4);
    await entry.loadElement("data-table");
    expect(document.documentElement.hasAttribute("nucleus-kit-error")).toBe(false);
  });

  it("counts a package that resolved without defining its tags as failed", async () => {
    // a page's `vite:preloadError` handler that calls preventDefault() resolves the import with nothing
    const { entry, imports } = await freshEntry();
    imports("super-input").mockImplementation(() => ({}) as never);
    const failure = entry.loadElement("super-input")!.catch((error) => error);
    await vi.advanceTimersByTimeAsync(4000);
    expect((await failure).message).toBe("[nucleus-kit] super-input defined no elements");
    expect(document.documentElement.getAttribute("nucleus-kit-error")).toBe("super-input");
  });

  it("never runs a package twice once it defined its tags", async () => {
    const { entry, imports } = await freshEntry();
    imports("web-authn").mockImplementationOnce(() => {
      defineTags("web-authn");
      throw new Error("failed after defining");
    });
    const loading = entry.loadElement("web-authn")!;
    await vi.advanceTimersByTimeAsync(1000);
    await expect(loading).resolves.toBeUndefined();
    expect(imports("web-authn")).toHaveBeenCalledOnce();
    expect(console.error).not.toHaveBeenCalled();
  });

  it("elementsReady waits for the startup batch, failures included, and never rejects", async () => {
    document.body.innerHTML = `<content-drawer></content-drawer><super-img></super-img>`;
    const { entry } = await freshEntry((imports) => imports("super-img").mockRejectedValue(new Error("offline")));
    const ready = vi.fn();
    entry.elementsReady.then(ready);
    await vi.advanceTimersByTimeAsync(3999);
    expect(ready).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await vi.advanceTimersByTimeAsync(0);
    expect(ready).toHaveBeenCalledWith(undefined);
  });
});

describe("nucleus-kit progressive entry: observing", () => {
  afterEach(cleanUp);

  it("observes a shadow root on request and stops when disposed", async () => {
    const { entry, imports } = await freshEntry();
    const host = document.createElement("div");
    const shadow = host.attachShadow({ mode: "open" });
    shadow.innerHTML = `<network-status></network-status>`;
    document.body.appendChild(host);
    const stop = entry.observeElements(shadow);
    await vi.waitFor(() => expect(imports("network-status")).toHaveBeenCalledOnce());
    stop();
    shadow.appendChild(document.createElement("scroll-into-view"));
    await settle();
    expect(imports("scroll-into-view")).not.toHaveBeenCalled();
  });
});

describe("nucleus-kit progressive idle loading", () => {
  const idleQueue: IdleRequestCallback[] = [];
  const stubIdle = () =>
    vi.stubGlobal(
      "requestIdleCallback",
      vi.fn((callback: IdleRequestCallback) => idleQueue.push(callback)),
    );
  /** Run the next pending idle callback once the sweep has asked for it. */
  const runIdle = async () => {
    await vi.waitFor(() => expect(idleQueue.length).toBe(1));
    idleQueue.shift()!({ didTimeout: false, timeRemaining: () => 50 });
  };
  /** `<meta name="nucleus-kit-idle" content>` in `<head>`. */
  const optIn = (content: string) =>
    document.head.insertAdjacentHTML("beforeend", `<meta name="nucleus-kit-idle" content="${content}">`);

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout"] });
  });

  afterEach(() => {
    cleanUp();
    idleQueue.length = 0;
    delete (navigator as { connection?: unknown }).connection;
  });

  it("loads nothing when not opted in", async () => {
    const { loaded } = await freshEntry();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(loaded()).toEqual([]);
  });

  it.each(["all", ""])('content="%s" loads every package, one per idle period', async (content) => {
    optIn(content);
    const { loaded } = await freshEntry();
    expect(loaded()).toEqual([]);
    await vi.advanceTimersByTimeAsync(100);
    expect(loaded()).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(100);
    expect(loaded()).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(100 * PACKAGES.length);
    expect(loaded()).toEqual(PACKAGES);
  });

  it("loads only the listed tags; a family is one package", async () => {
    optIn(" content-drawer\n content-tabs  content-tabs-body ");
    const { loaded, imports } = await freshEntry();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(loaded()).toEqual(["content-drawer", "content-tabs"]);
    expect(imports("content-tabs")).toHaveBeenCalledTimes(1);
  });

  it("warns about unknown tags and loads the rest", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    optIn("x-nope data-table");
    const { loaded } = await freshEntry();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(warn).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledWith("[nucleus-kit] unknown idle tag <x-nope>");
    expect(loaded()).toEqual(["data-table"]);
  });

  it("ignores the old <body nucleus-kit-idle> and <script data-idle> spellings", async () => {
    document.body.setAttribute("nucleus-kit-idle", "");
    document.head.insertAdjacentHTML("beforeend", `<script type="x-test" data-idle="super-form"></script>`);
    const { loaded } = await freshEntry();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(loaded()).toEqual([]);
    document.body.removeAttribute("nucleus-kit-idle");
    document.head.querySelectorAll("script").forEach((script) => script.remove());
  });

  it("waits for the page load event", async () => {
    vi.spyOn(document, "readyState", "get").mockReturnValue("loading");
    optIn("content-drawer");
    const { loaded } = await freshEntry();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(loaded()).toEqual([]);
    window.dispatchEvent(new Event("load"));
    await vi.advanceTimersByTimeAsync(100);
    expect(loaded()).toEqual(["content-drawer"]);
  });

  it("does nothing in data-saver mode", async () => {
    Object.defineProperty(navigator, "connection", { value: { saveData: true }, configurable: true });
    optIn("all");
    const { loaded } = await freshEntry();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(loaded()).toEqual([]);
  });

  it("uses requestIdleCallback: next package only after the previous one evaluated", async () => {
    stubIdle();
    const { entry, imports } = await freshEntry();
    let evaluate!: (value: unknown) => void;
    imports("content-drawer").mockImplementation(
      () => new Promise((resolve) => (evaluate = (value) => (defineTags("content-drawer"), resolve(value))))
    );
    const done = entry.idleLoadElements(["content-drawer", "data-table"]);
    await runIdle();
    expect(requestIdleCallback).toHaveBeenCalledWith(expect.any(Function), { timeout: 3000 });
    await vi.waitFor(() => expect(imports("content-drawer")).toHaveBeenCalledOnce());
    await vi.advanceTimersByTimeAsync(10_000);
    expect(idleQueue).toHaveLength(0);
    expect(imports("data-table")).not.toHaveBeenCalled();
    evaluate({});
    await runIdle();
    await done;
    expect(imports("data-table")).toHaveBeenCalledOnce();
  });

  it("skips packages the observer already loaded", async () => {
    stubIdle();
    const { entry, imports } = await freshEntry();
    document.body.innerHTML = `<content-drawer></content-drawer>`;
    await vi.waitFor(() => expect(imports("content-drawer")).toHaveBeenCalledOnce());
    const done = entry.idleLoadElements(["content-drawer", "data-table"]);
    await runIdle();
    await done;
    expect(requestIdleCallback).toHaveBeenCalledOnce();
    expect(imports("content-drawer")).toHaveBeenCalledOnce();
    expect(imports("data-table")).toHaveBeenCalledOnce();
  });

  it("does not reload a package when its tag appears after the sweep", async () => {
    const { entry, imports } = await freshEntry();
    await Promise.all([entry.idleLoadElements(["super-form"]), vi.advanceTimersByTimeAsync(100)]);
    document.body.innerHTML = `<super-form></super-form>`;
    await vi.advanceTimersByTimeAsync(100);
    expect(imports("super-form")).toHaveBeenCalledOnce();
  });

  it("keeps going after a failed import, which is only logged: one try, no event, no attribute", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const errors = vi.fn();
    window.addEventListener("nucleus-kit-error", errors);
    const { entry, imports } = await freshEntry();
    imports("content-drawer").mockRejectedValue(new Error("offline"));
    await Promise.all([
      entry.idleLoadElements(["content-drawer", "data-table"]),
      vi.advanceTimersByTimeAsync(200),
    ]);
    window.removeEventListener("nucleus-kit-error", errors);
    expect(imports("content-drawer")).toHaveBeenCalledOnce();
    expect(imports("data-table")).toHaveBeenCalledOnce();
    expect(console.error).toHaveBeenCalledWith("[nucleus-kit] failed to load <content-drawer>", expect.any(Error));
    expect(errors).not.toHaveBeenCalled();
    expect(document.documentElement.hasAttribute("nucleus-kit-error")).toBe(false);
  });

  it("an element that needs a failed prefetch loads it in earnest", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    stubIdle();
    const { entry, imports } = await freshEntry();
    let fail!: (error: Error) => void;
    imports("content-drawer").mockImplementationOnce(() => new Promise((_, reject) => (fail = reject)));
    const done = entry.idleLoadElements(["content-drawer"]);
    await runIdle();
    await vi.waitFor(() => expect(imports("content-drawer")).toHaveBeenCalledOnce());
    document.body.innerHTML = `<content-drawer></content-drawer>`;
    const loading = entry.loadElement("content-drawer")!;
    fail(new Error("offline"));
    await done;
    await expect(loading).resolves.toBeUndefined();
    expect(imports("content-drawer")).toHaveBeenCalledTimes(2);
    expect(document.documentElement.hasAttribute("nucleus-kit-error")).toBe(false);
  });
});
