import { KitLogger } from "@excom/kit-logger";
import { selectOne } from "@excom/kit-utils";
import { LoadableElement } from "@excom/loadable-element";
import { ConstructorType, Neutron, TEvent } from "@excom/neutron";

const TAG = "super-img";
const RATIO = "--super-img-ratio";
/** Attributes that pick the image: on the `<img>`, on a `<picture>`'s `<source>`. */
const IMG_SOURCES = ["src", "srcset", "sizes"];
const SOURCE_SOURCES = ["srcset", "sizes", "media", "type"];

export interface SuperImgSuccessProvision {
  currentSrc: string;
  naturalWidth: number;
  naturalHeight: number;
}

export interface SuperImgErrorProvision {
  currentSrc: string;
  /** Requests made, the first one included. */
  attempts: number;
}

export type SuperImgProvision =
  | SuperImgSuccessProvision
  | SuperImgErrorProvision;

export type SuperImgLoadingEvent = TEvent & {
  type: "super-img-loading";
  detail: void;
};

export type SuperImgSuccessEvent = TEvent & {
  type: "super-img-success";
  detail: SuperImgSuccessProvision;
};

export type SuperImgErrorEvent = TEvent & {
  type: "super-img-error";
  detail: SuperImgErrorProvision;
};

/**
 * The tracked `<img>`: the first unslotted `<img>` / `<picture>` child (other
 * children are skipped), or that `<picture>`'s `<img>`.
 */
const primaryOf = (el: Element) => {
  const node = el.querySelector(":scope > :is(img, picture):not([slot])");
  const img =
    node?.localName === "picture" ? node.querySelector(":scope > img") : node;
  return img?.localName === "img" ? (img as HTMLImageElement) : null;
};

/**
 * What a retry / `--reload` re-assigns: the `<img>`'s `src`, else its
 * `srcset`, else its `<picture>`'s first `<source srcset>`.
 */
const retryTargetOf = (
  img?: HTMLImageElement | null
): [Element, string] | null => {
  const name = ["src", "srcset"].find((n) => img?.hasAttribute(n));
  if (name) return [img!, name];
  const source =
    img?.parentElement?.localName === "picture"
      ? img.parentElement.querySelector(":scope > source[srcset]")
      : null;
  return source ? [source, "srcset"] : null;
};

/**
 * The only write to the author's image: a source re-assigned to itself, so
 * the browser requests it again. The observer ignores same-value writes.
 */
const reassign = ([node, name]: [Element, string]) =>
  node.setAttribute(name, node.getAttribute(name)!);

/** Nothing requested yet: no `src` / `srcset`, no `<source srcset>`. */
const isEmpty = (img: HTMLImageElement) => !retryTargetOf(img);

/** An author change to the primary's sources. A same-value write (a retry) is not one. */
const isSourceChange = (img: HTMLImageElement, record: MutationRecord) => {
  const picture =
    img.parentElement?.localName === "picture" ? img.parentElement : null;
  if (record.type === "childList")
    return !!picture && record.target === picture;
  const node = record.target as Element;
  const watched =
    node === img
      ? IMG_SOURCES
      : picture && node.parentElement === picture
        ? SOURCE_SOURCES
        : [];
  const name = record.attributeName!;
  return watched.includes(name) && record.oldValue !== node.getAttribute(name);
};

const measure = (img: HTMLImageElement): SuperImgSuccessProvision => ({
  currentSrc: img.currentSrc,
  naturalWidth: img.naturalWidth,
  naturalHeight: img.naturalHeight,
});

/** After `load`: waits for the decode. A rejected decode still counts as loaded. */
const decoded = async (img: HTMLImageElement) => {
  try {
    await img.decode();
  } catch {
    // shown anyway
  }
  return measure(img);
};

/**
 * Found complete with no width: an SVG without intrinsic size (Firefox /
 * Safari) or a broken image. Decoding tells them apart; a rejection is broken.
 */
const probed = async (img: HTMLImageElement) => {
  await img.decode();
  return measure(img);
};

/** Invalid `file-ref` values already warned about, per element. */
const warnedRefs = new WeakMap<Element, string>();

/** The `file-ref` input, resolved when used: it may come later in the page. */
const fileInputOf = (el: HTMLElement & { fileRef?: string | null }) => {
  const ref = el.fileRef;
  if (!ref) return null;
  try {
    return selectOne(ref, { scope: el }) as HTMLInputElement | null;
  } catch {
    if (warnedRefs.get(el) !== ref) {
      warnedRefs.set(el, ref);
      KitLogger.warn(TAG, `invalid \`file-ref\` selector "${ref}"`);
    }
    return null;
  }
};

/**
 * Image `load` / `error` do not bubble: the host hears them in capture. Native
 * listeners, as Neutron would read `error` as the tag-prefixed
 * `super-img-error`; a move keeps them, `_stop` removes them.
 */
const toggleImageListeners = (
  el: HTMLElement & { _handleImage: (e: Event) => void },
  on: boolean
) =>
  ["load", "error"].forEach((type) =>
    el[on ? "addEventListener" : "removeEventListener"](
      type,
      el._handleImage,
      true
    )
  );

/** `change` / `reset` on the root node, in capture: `_handleFile` filters them. */
const toggleFileListeners = (
  root: Node | null | undefined,
  handler: (e: Event) => void,
  on: boolean
) =>
  root &&
  ["change", "reset"].forEach((type) =>
    root[on ? "addEventListener" : "removeEventListener"](type, handler, true)
  );

type SyncReason = "connect" | "node" | "source";

/** Methods as the element exposes them; typed up front so they can reach each other. */
interface Methods {
  _start: () => void;
  _stop: () => void;
  _sync: (reason: SyncReason) => void;
  _recheck: () => void;
  _warnIfEmpty: () => void;
  _fail: () => void;
  _retry: () => void;
  _succeed: (provision: SuperImgSuccessProvision | null) => void;
  _handleImage: (e: Event) => void;
  _handleMutations: (records: MutationRecord[]) => void;
  _bindFile: () => void;
  _handleFile: (e: Event) => void;
  _showFile: () => void;
  _clearPreview: () => void;
}

/**
 * An `<img>` / `<picture>` that loads gracefully: a placeholder (blur-up /
 * LQIP / skeleton) until the image is ready, automatic retries for flaky
 * CDNs, a fallback on a broken link, and a live preview of the photo
 * picked in a file input (avatar / profile picture upload), with loading /
 * success / error states for CSS and Quark. Wrap your image and mark the
 * helpers with `slot`; `srcset`, `sizes` and `loading="lazy"` keep
 * working, and the image shows without JavaScript.
 *
 * @summary Load states, retries, placeholder, fallback and file preview for an `<img>`.
 *
 * @example
 * <super-img retry-count="2">
 *   <img src="/photos/1.jpg" alt="A photo" width="320" height="200">
 *   <img slot="placeholder" src="/photos/1-tiny.jpg" alt="">
 *   <img slot="fallback" src="/photos/missing.svg" alt="" loading="lazy">
 * </super-img>
 *
 * @child :is(img,picture):not([slot]) - The image: the first direct child
 *   that is an `<img>` / `<picture>` without `slot`. Never rewritten.
 *   Changing its source (`src` / `srcset` / `sizes`, a `<source>`) loads
 *   again.
 * @child ?[slot="placeholder"] - Any element, shown until the image first
 *   loads / fails. With one, the image is revealed once decoded; without
 *   one it stays visible like a plain `<img>`, so it can be the page's
 *   LCP.
 * @child ?[slot="fallback"] - Any element, shown while `is-error`. It
 *   hides the image, so give it its own `alt` / text; a broken image
 *   without one shows its `alt`.
 * @child ?img[slot="preview"] - Shows the image picked in `file-ref`.
 *
 * @command --reload - Requests the image again (its `src`, else `srcset`,
 *   else its `<picture>`'s first `<source srcset>`, re-assigned to itself)
 *   with a fresh `retry-count`.
 *
 * @cssprop --super-img-ratio - The loaded image's `naturalWidth /
 *   naturalHeight`, set on the element on success and removed on error /
 *   when the image is removed. For layouts that follow the image's shape
 *   (`aspect-ratio: var(--super-img-ratio)` on a wrapper / caption).
 *
 * @fires super-img-loading - The image (or a retry / reload of it) is
 *   loading (`is-loading`).
 * @type SuperImgLoadingEvent
 * @fires super-img-success - The image loaded and decoded (`is-success`).
 *   `event.detail` is the new `provision`. Moving the element keeps its
 *   state; removing and re-adding it reads the image and fires again.
 * @type SuperImgSuccessEvent
 * @fires super-img-error - The image failed and no retry is left
 *   (`is-error`). `event.detail` is the new `provision`.
 * @type SuperImgErrorEvent
 */
export const SuperImg = Neutron.compose([
  LoadableElement,
  Neutron({
    tag: "super-img",
    props: {
      // options
      /**
       * @option
       * Extra attempts after the image fails, before `is-error`: a flaky
       * network / CDN often answers the second time. Each retry requests the
       * image again, like `--reload`.
       * @default 0
       */
      retryCount: { type: Number, defaultValue: () => 0 },
      /**
       * @option
       * Wait before each retry, in milliseconds.
       * @default 1000
       */
      retryDelayMs: { type: Number, defaultValue: () => 1000 },
      /**
       * @option
       * An `<input type="file">` whose picked image shows in
       * `<img slot="preview">` before upload: avatar / profile picture /
       * photo upload previews. Read each time it changes, so the input may
       * come later in the page.
       * @values <CSS Selector>
       */
      fileRef: String,
      // state; from LoadableElement, repeated so the docs here are local
      /**
       * @state
       * The image is loading, or waiting to retry. Also set while an
       * `<img>` with no source waits for one.
       */
      isLoading: Boolean,
      /**
       * @state
       * The image loaded and decoded. Mutually exclusive with `is-loading`
       * and `is-error`.
       */
      isSuccess: Boolean,
      /**
       * @state
       * The image failed and no retry is left: the fallback shows.
       */
      isError: Boolean,
      /**
       * @state
       * The image has been shown and no failure followed. Stays set while a
       * `--reload` / new source loads, so the old image stays on screen.
       */
      didLoad: Boolean,
      /**
       * @state
       * `<img slot="preview">` shows the image picked in `file-ref`.
       */
      isPreviewing: Boolean,
      /**
       * @provision
       * Success: `{ currentSrc, naturalWidth, naturalHeight }`. Error:
       * `{ currentSrc, attempts }` (requests made, the first one included).
       * Not reflected as an attribute.
       * @type SuperImgProvision
       */
      provision: Object as unknown as ConstructorType<SuperImgProvision>,
      // private
      _primary: { type: HTMLImageElement, store: "weak" },
      _outlet: { type: HTMLImageElement, store: "weak" },
      _observer: Object as unknown as ConstructorType<MutationObserver>,
      _decode: Promise as ConstructorType<Promise<SuperImgSuccessProvision>>,
      _retryTimer: Object as unknown as ConstructorType<
        ReturnType<typeof setTimeout>
      >,
      // after a source change / `--reload`: catches an image that fires nothing
      _recheckTimer: Object as unknown as ConstructorType<
        ReturnType<typeof setTimeout>
      >,
      // where the `file-ref` listeners are
      _fileRoot: {
        type: Object as unknown as ConstructorType<Node>,
        store: "weak",
      },
      // retries made for the current request
      _attempts: { type: Number, defaultValue: () => 0 },
      _previewUrl: String,
    },
  }),
])
  .withTypes<Methods>()
  .defineMethods({
    _start: (el) => {
      el._observer?.disconnect();
      const observer = new MutationObserver(el._handleMutations);
      observer.observe(el, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeOldValue: true,
        attributeFilter: [...new Set([...IMG_SOURCES, ...SOURCE_SOURCES])],
      });
      toggleImageListeners(el, true);
      return [
        { _observer: observer },
        { _bindFile: [] },
        { _sync: ["connect"] },
      ];
    },
    _stop: (el) => {
      const { _observer, _retryTimer, _recheckTimer, _fileRoot } = el;
      _observer?.disconnect();
      clearTimeout(_retryTimer ?? undefined);
      clearTimeout(_recheckTimer ?? undefined);
      toggleImageListeners(el, false);
      // a real reconnect binds to its new root
      toggleFileListeners(_fileRoot, el._handleFile, false);
      return [
        {
          _observer: null,
          _retryTimer: null,
          _recheckTimer: null,
          _decode: null,
          _fileRoot: null,
        },
        { _clearPreview: [] },
      ];
    },
    // (Re)read the image. A node may arrive (or upgrade) already loaded /
    // broken; a source change ends in `load` / `error`, or picks the image
    // already shown and fires nothing (`_recheck`)
    _sync: (el, reason: SyncReason) => {
      clearTimeout(el._retryTimer ?? undefined);
      clearTimeout(el._recheckTimer ?? undefined);
      const img = primaryOf(el);
      const reset = {
        _primary: img,
        _retryTimer: null,
        _recheckTimer: null,
        _decode: null,
        _attempts: 0,
      };
      if (!img) {
        // the parser may not have reached the children yet
        if (reason === "connect") setTimeout(el._warnIfEmpty);
        el.style.removeProperty(RATIO);
        return [reset, { provision: null }, { _resetLoadState: [] }];
      }
      if (reason === "source")
        return [
          reset,
          { _setLoading: [] },
          { _recheckTimer: setTimeout(el._recheck) },
        ];
      // loaded before upgrade: no decode wait, so it never blinks
      if (img.complete && img.naturalWidth > 0)
        return [reset, { _succeed: [null] }];
      // `complete` with nothing requested yet is not broken: wait for a source
      if (img.complete && !isEmpty(img))
        return [reset, { _setLoading: [] }, { _decode: probed(img) }];
      return [reset, { _setLoading: [] }];
    },
    _recheck: (el) => {
      const img = el._primary;
      const shown =
        el.isLoading &&
        !el._retryTimer &&
        !el._decode &&
        img?.complete &&
        img.naturalWidth > 0;
      return [{ _recheckTimer: null }, shown && { _succeed: [null] }].filter(
        Boolean
      );
    },
    _warnIfEmpty: (el) => {
      if (el.isConnected && !primaryOf(el))
        KitLogger.warn(TAG, "needs an <img> / <picture> child without `slot`");
    },
    // Retry while any are left, else `is-error`
    _fail: (el) => {
      const { _primary: img, _attempts, retryCount, retryDelayMs } = el;
      if (_attempts < retryCount && retryTargetOf(img))
        return [
          !el.isLoading && { _setLoading: [] },
          {
            _attempts: _attempts + 1,
            _retryTimer: setTimeout(el._retry, retryDelayMs),
          },
        ].filter(Boolean);
      el.style.removeProperty(RATIO);
      const error: SuperImgErrorProvision = {
        currentSrc: img?.currentSrc ?? "",
        attempts: _attempts + 1,
      };
      return { _retryTimer: null, _setError: [error] };
    },
    _retry: ({ _primary: img }) => {
      const target = retryTargetOf(img);
      if (target) reassign(target);
      return { _retryTimer: null };
    },
    _succeed: (el, provision: SuperImgSuccessProvision | null) => {
      const next = provision ?? measure(el._primary!);
      const { naturalWidth: w, naturalHeight: h } = next;
      if (w > 0 && h > 0) el.style.setProperty(RATIO, `${w / h}`);
      else el.style.removeProperty(RATIO);
      return { _attempts: 0, _setSuccess: [next] };
    },
    _handleImage: (el, e: Event) => {
      const img = el._primary;
      // helpers / nested `super-img`s never touch the states
      if (!img || e.target !== img) return;
      if (e.type === "error") return [{ _decode: null }, { _fail: [] }];
      // already reported (found complete when the node came in)
      const provision = el.provision as SuperImgSuccessProvision | null;
      if (el.isSuccess && provision?.currentSrc === img.currentSrc) return;
      return { _decode: decoded(img) };
    },
    _handleMutations: (el, records: MutationRecord[]) => {
      const img = primaryOf(el);
      if (img !== el._primary) return { _sync: ["node"] };
      return (
        !!img &&
        records.some((record) => isSourceChange(img, record)) && {
          _sync: ["source"],
        }
      );
    },
    // Preview: `change` / `reset` anywhere in the root, filtered to `file-ref`
    _bindFile: (el) => {
      const root = el.fileRef ? el.getRootNode() : null;
      if (root === el._fileRoot) return;
      toggleFileListeners(el._fileRoot, el._handleFile, false);
      toggleFileListeners(root, el._handleFile, true);
      return { _fileRoot: root };
    },
    _handleFile: (el, e: Event) => {
      const input = fileInputOf(el);
      if (!input || (e.target !== input && e.target !== input.form)) return;
      // a form resets its fields after its `reset` event
      if (e.type === "reset") setTimeout(el._showFile);
      else return { _showFile: [] };
    },
    _showFile: (el) => {
      if (!el.isConnected) return;
      const outlet = el.querySelector<HTMLImageElement>(
        ':scope > img[slot="preview"]'
      );
      if (!outlet) {
        KitLogger.warn(TAG, '`file-ref` needs an <img slot="preview"> child');
        return;
      }
      const file = fileInputOf(el)?.files?.[0];
      const url = file?.type.startsWith("image/")
        ? URL.createObjectURL(file)
        : null;
      return [
        { _clearPreview: [] },
        url && { _outlet: outlet, _previewUrl: url, isPreviewing: true },
        url && { _outlet: { src: url } },
      ].filter(Boolean);
    },
    _clearPreview: ({ _previewUrl, _outlet }) => {
      if (_previewUrl) URL.revokeObjectURL(_previewUrl);
      return [
        _outlet && { _outlet: { removeAttribute: ["src"] } },
        { _outlet: null, _previewUrl: null, isPreviewing: false },
      ].filter(Boolean);
    },
  })
  .onPromiseResolved("_decode", (_, result) => [
    { _decode: null },
    { _succeed: [result._decode] },
  ])
  // only `probed` rejects: a complete image with no width that is broken
  .onPromiseRejected("_decode", () => [{ _decode: null }, { _fail: [] }])
  .onEffect(["fileRef"], ({ isMounted }) => isMounted && { _bindFile: [] })
  .onCommand("--reload", (el) => {
    const target = retryTargetOf(el._primary);
    if (!target) return;
    clearTimeout(el._retryTimer ?? undefined);
    clearTimeout(el._recheckTimer ?? undefined);
    reassign(target);
    return [
      { _retryTimer: null, _decode: null, _attempts: 0 },
      { _setLoading: [] },
      { _recheckTimer: setTimeout(el._recheck) },
    ];
  })
  // A move keeps everything (rebinding file listeners if the root changed);
  // a real removal stops, a real reconnect restarts
  .onConnected(({ isMoving }) =>
    isMoving ? { _bindFile: [] } : { _start: [] }
  )
  .onDisconnected(({ isMoving }) => !isMoving && { _stop: [] });
