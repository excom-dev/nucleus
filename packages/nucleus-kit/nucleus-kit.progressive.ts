/**
 * The progressive NucleusKit: registers nothing up front, imports each
 * element's package the first time its tag appears in the document (initial
 * scan, then every inserted subtree). Importing it is the whole setup.
 *
 * - CDN / `<script type="module">`: `dist/nucleus-kit.progressive.min.js`
 *   is prebuilt, its packages are chunks under `dist/progressive/`, fetched
 *   once each, a chunk's own imports in parallel with it. Chunk names carry
 *   no hash: serve it from a versioned path (`…/nucleus-kit@1.2.3/dist/…`),
 *   and from one URL per page (two URLs run two copies).
 * - CSP: the chunk preloads carry the nonce of `<meta property="csp-nonce" nonce="…">`.
 * - A page's `vite:preloadError` handler also sees the kit's own dynamic
 *   imports (chunks, Quark modules).
 * - Bundler: `@excom/nucleus-kit/nucleus-kit.progressive` keeps its
 *   `@excom/*` imports, so the bundler splits them and an app's own
 *   `@excom/*` import is the same module, when the app depends on that
 *   package directly, at the version the kit uses.
 * - Prerendered pages: the packages for the tags present at startup load
 *   before hydration ends, so those elements adopt the server markup.
 */
import { _bootHydration, holdHydration } from "@excom/kit-utils";

type Loader = () => Promise<unknown>;

/**
 * The logger NucleusKit elements use: `KitLogger.level = 2` shows warnings.
 * Same object as `@excom/kit-logger`'s only in the bundler build.
 */
export { KitLogger } from "@excom/kit-logger";

/** Package (its chunk is `progressive/<name>.min.js`) → its loader. */
const PACKAGES: Readonly<Record<string, Loader>> = {
  "clipboard-copy": () => import("@excom/clipboard-copy"),
  "content-carousel": () => import("@excom/content-carousel"),
  "content-drawer": () => import("@excom/content-drawer"),
  "content-tabs": () => import("@excom/content-tabs"),
  "data-table": () => import("@excom/data-table"),
  "detect-browser": () => import("@excom/detect-browser"),
  "detect-features": () => import("@excom/detect-features"),
  "detect-media": () => import("@excom/detect-media"),
  "detect-permission": () => import("@excom/detect-permission"),
  "detect-visibility": () => import("@excom/detect-visibility"),
  "dialog-anchor": () => import("@excom/dialog-anchor"),
  "dismiss-watcher": () => import("@excom/dismiss-watcher"),
  "dom-observer": () => import("@excom/dom-observer"),
  "event-handler": () => import("@excom/event-handler"),
  "gesture-handler": () => import("@excom/gesture-handler"),
  "include-content": () => import("@excom/include-content"),
  "network-status": () => import("@excom/network-status"),
  "provider-fetch": () => import("@excom/provider-fetch"),
  "provider-geolocation": () => import("@excom/provider-geolocation"),
  "provider-orientation": () => import("@excom/provider-orientation"),
  "provider-sse": () => import("@excom/provider-sse"),
  "provider-storage": () => import("@excom/provider-storage"),
  "provider-websocket": () => import("@excom/provider-websocket"),
  "quark-sheet": () => import("@excom/quark-sheet"),
  "scroll-into-view": () => import("@excom/scroll-into-view"),
  "service-worker": () => import("@excom/service-worker"),
  "spa-route": () => import("@excom/spa-route"),
  "super-form": () => import("@excom/super-form"),
  "super-img": () => import("@excom/super-img"),
  "super-input": () => import("@excom/super-input"),
  "web-authn": () => import("@excom/web-authn"),
};

/** The tags of a package that defines more than its own name. */
const FAMILIES: Readonly<Record<string, string[]>> = {
  "content-carousel": ["content-carousel", "content-carousel-slide"],
  "content-tabs": ["content-tabs", "content-tabs-body", "content-tabs-header"],
  "data-table": ["data-table", "data-th"],
  "spa-route": ["spa-a", "spa-manager", "spa-route"],
};

const tagsOf = (pkg: string) => FAMILIES[pkg] ?? [pkg];

/** Element tag → the package that defines it. */
const PACKAGE_OF: Readonly<Record<string, string>> = Object.freeze(
  Object.fromEntries(
    Object.keys(PACKAGES).flatMap((pkg) => tagsOf(pkg).map((tag) => [tag, pkg]))
  )
);

/** Every tag the progressive entry loads: one per NucleusKit element. */
export const PROGRESSIVE_TAGS: readonly string[] = Object.freeze(
  Object.keys(PACKAGE_OF)
);

const SELECTOR = PROGRESSIVE_TAGS.join(",");

/** Wait (ms) before each retry of a failed package import. */
const RETRY_DELAYS = [1000, 3000];

/** `<html>` attribute listing the tags whose package failed to load. */
const ERROR_ATTR = "nucleus-kit-error";

/**
 * This module is the prebuilt entry, its chunks beside it: a retry can ask
 * for a chunk under a new URL. A variable, not `import.meta.url` itself, in
 * `new URL()`: Vite would turn that into an asset glob.
 */
const ENTRY_URL = import.meta.url;
const PREBUILT = new URL(ENTRY_URL).pathname.endsWith(
  "/nucleus-kit.progressive.min.js"
);

/** `quiet`: an idle prefetch, no element waits on it. */
const pending = new Map<
  string,
  { promise: Promise<unknown>; quiet: boolean }
>();

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const defined = (pkg: string) =>
  tagsOf(pkg).every((tag) => customElements.get(tag));

/**
 * Import `pkg` once. A retry (`retry` > 0) of the prebuilt entry imports
 * the chunk as `<chunk>?retry=<n>`: the browser keeps a failed module fetch
 * per URL, so the same URL would fail at once.
 */
const importOnce = async (pkg: string, retry: number) => {
  // an earlier try ran the package but failed after: never define twice
  if (retry && defined(pkg)) return;
  await (retry && PREBUILT
    ? import(
        /* @vite-ignore */ new URL(
          `./progressive/${pkg}.min.js?retry=${retry}`,
          ENTRY_URL
        ).href
      )
    : PACKAGES[pkg]());
  // resolved without defining: a page's `vite:preloadError` handler called preventDefault()
  if (!defined(pkg))
    throw new Error(`[nucleus-kit] ${pkg} defined no elements`);
};

/** `importOnce`, retried after each of `delays`; rejects with the last error. */
const attempt = async (
  pkg: string,
  delays: number[],
  retry = 0
): Promise<void> => {
  try {
    await importOnce(pkg, retry);
  } catch (error) {
    if (retry >= delays.length) throw error;
    await sleep(delays[retry]);
    await attempt(pkg, delays, retry + 1);
  }
};

/** Add (or drop) the tags of `pkg` in `<html nucleus-kit-error>`. */
const markFailed = (pkg: string, failed: boolean) => {
  const root = document.documentElement;
  const listed = root.getAttribute(ERROR_ATTR)?.match(/\S+/g) ?? [];
  const family = tagsOf(pkg);
  const tags = [
    ...listed.filter((tag) => !family.includes(tag)),
    ...(failed ? family : []),
  ];
  if (tags.length) root.setAttribute(ERROR_ATTR, tags.join(" "));
  else if (listed.length) root.removeAttribute(ERROR_ATTR);
};

/** Start loading `pkg`. `quiet` (idle prefetch): one try, a failure is only logged. */
const load = (tag: string, pkg: string, quiet: boolean) => {
  const entry = { quiet, promise: undefined as unknown as Promise<unknown> };
  pending.set(pkg, entry);
  entry.promise = (async () => {
    try {
      await attempt(pkg, quiet ? [] : RETRY_DELAYS);
      markFailed(pkg, false);
    } catch (error) {
      // unless an element took over the prefetch meanwhile
      if (pending.get(pkg) == entry) pending.delete(pkg);
      console.error(`[nucleus-kit] failed to load <${tag}>`, error);
      if (!quiet) {
        markFailed(pkg, true);
        document.documentElement.dispatchEvent(
          new CustomEvent("nucleus-kit-error", {
            bubbles: true,
            detail: { tag, error },
          })
        );
      }
      throw error;
    }
  })();
  return entry.promise;
};

/** An element waits on an idle prefetch in flight: if that fails, load it in earnest. */
const takeOver = (tag: string, pkg: string, prefetch: Promise<unknown>) => {
  const promise: Promise<unknown> = (async () => {
    try {
      await prefetch;
    } catch {
      await load(tag, pkg, false);
    }
  })();
  pending.set(pkg, { promise, quiet: false });
  return promise;
};

/**
 * Load (once) the package defining `tag`. Resolves when its elements are
 * defined; `undefined` for tags NucleusKit does not know. A failed import is
 * retried after 1 s, then 3 s. That recovers a chunk that failed to arrive;
 * when a chunk it shares with others (e.g. Quark's) failed, the browser keeps
 * that failure until a reload. When the last try fails it rejects, logs,
 * lists the package's tags in `<html nucleus-kit-error>` and fires a bubbling
 * `nucleus-kit-error` on `<html>` (`detail: { tag, error }`), e.g. to show
 * an offline / "reload" notice. The next sighting of the tag, or the next
 * call, tries again; a success drops the tags from the attribute.
 */
export const loadElement = (tag: string): Promise<unknown> | undefined => {
  if (!Object.hasOwn(PACKAGE_OF, tag)) return undefined;
  const pkg = PACKAGE_OF[tag];
  const current = pending.get(pkg);
  if (!current) return load(tag, pkg, false);
  return current.quiet ? takeOver(tag, pkg, current.promise) : current.promise;
};

/** Start loading the packages for the kit tags in `node` and below; failures are reported by `loadElement`. */
const scan = (node: Node): Promise<unknown>[] =>
  [
    ...(node instanceof Element ? [node.localName] : []),
    ...("querySelectorAll" in node
      ? Array.from(
          (node as ParentNode).querySelectorAll(SELECTOR),
          (el) => el.localName
        )
      : []),
  ].flatMap((tag) => loadElement(tag)?.catch(() => {}) ?? []);

/** Watch `root`: `initial` is what its first scan started, `stop` disposes. */
const observe = (root: Document | Element | ShadowRoot) => {
  const initial = scan(root);
  const observer = new MutationObserver((records) => {
    for (const record of records) record.addedNodes.forEach(scan);
  });
  observer.observe(root, { childList: true, subtree: true });
  return { initial, stop: () => observer.disconnect() };
};

/**
 * Load the NucleusKit elements as their tags appear under `root` (an initial
 * scan, then every inserted subtree). Returns a disposer. The entry watches
 * `document` itself; call this for a shadow root.
 */
export const observeElements = (
  root: Document | Element | ShadowRoot
): (() => void) => observe(root).stop;

const loaded = new Promise((resolve) =>
  document.readyState == "complete"
    ? resolve(0)
    : window.addEventListener("load", resolve, { once: true })
);

/** Next idle period (≤ 3 s away); a 100 ms timer without `requestIdleCallback` (Safari). */
const idle = () =>
  new Promise((resolve) =>
    typeof requestIdleCallback == "function"
      ? requestIdleCallback(resolve, { timeout: 3000 })
      : setTimeout(resolve, 100)
  );

/** Data-saver mode (Chromium; `prefers-reduced-data` ships nowhere yet). */
const saveData = () =>
  (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;

/**
 * After `load`, prefetch the packages behind `tags` (default all) one per idle
 * period, skipping loaded ones, unknown tags (warned) and Save-Data mode, so
 * later views, dialogs and SPA navigations upgrade with no round-trip. One
 * try each; a failure is only logged (an element that later needs the
 * package loads it with retries). The entry calls this itself for
 * `<meta name="nucleus-kit-idle">`.
 */
export const idleLoadElements = async (
  tags: readonly string[] = PROGRESSIVE_TAGS
): Promise<void> => {
  const known = tags.filter(
    (tag) =>
      PROGRESSIVE_TAGS.includes(tag) ||
      console.warn(`[nucleus-kit] unknown idle tag <${tag}>`)
  );
  await loaded;
  if (saveData()) return;
  // one tag per package, so a family is one idle slot
  const queue = new Map(known.map((tag) => [PACKAGE_OF[tag], tag]));
  for (const [pkg, tag] of queue) {
    if (pending.has(pkg)) continue;
    await idle();
    // no element waits on it: one try, a failure is only logged
    await (pending.get(pkg)?.promise ?? load(tag, pkg, true)).catch(() => {});
  }
};

/**
 * `<meta name="nucleus-kit-idle" content="spa-route super-form">` in `<head>`:
 * idle-load the packages behind those tags once the page has loaded;
 * `content="all"` loads every package.
 */
const idleFromMeta = async () => {
  await loaded;
  const content = document.querySelector<HTMLMetaElement>(
    'meta[name="nucleus-kit-idle"]'
  )?.content;
  if (content == null) return;
  const tags: string[] = content.match(/\S+/g) ?? [];
  await idleLoadElements(
    tags.length && !tags.includes("all") ? tags : PROGRESSIVE_TAGS
  );
};

const settled = async (loads: Promise<unknown>[]) => {
  await Promise.all(loads);
};

// prerendered page: open the hydration window before any package loads. Not
// a prerendered page: a no-op, as is the hold below.
_bootHydration();

/**
 * Resolves once the packages for the tags in the document at startup have
 * loaded or failed (retries included): e.g. reveal a page kept hidden until
 * its elements upgrade, or start work that reads their state. Never rejects;
 * failures come through `nucleus-kit-error`. On a prerendered page the
 * hydration window stays open until it resolves.
 */
export const elementsReady: Promise<void> = holdHydration(
  settled(observe(document).initial)
);

idleFromMeta();
