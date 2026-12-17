import { KitLogger } from "@excom/kit-logger";
import { selectOne } from "@excom/kit-utils";
import { Neutron, TEvent } from "@excom/neutron";

export type ClipboardCopySuccessEvent = TEvent & {
  type: "clipboard-copy-success";
  detail: { text: string };
};

export type ClipboardCopyErrorEvent = TEvent & {
  type: "clipboard-copy-error";
  detail: { error: unknown };
};

const FIELDS = "input, textarea, select, output";

/** Field: its `value` untouched. Else the rendered text, trimmed. */
const readText = (node: HTMLElement) =>
  node.matches(FIELDS)
    ? (node as HTMLInputElement).value
    : node.innerText.trim();

/** Resolves the text, writes it; the text comes back for the success event. */
const write = async (el: HTMLElement, ref: string | null) => {
  const node = ref ? selectOne(ref, { scope: el }) : el;
  if (!node) throw new Error(`clipboard-copy: no element matches "${ref}"`);
  const text = readText(node as HTMLElement);
  await navigator.clipboard.writeText(text);
  return text;
};

/**
 * The "Copy" button behind code snippets, invite links and API keys. Put
 * the text inside it and invoke `--copy` from any
 * `<button command="--copy" commandfor="…">`; `did-copy` and
 * `clipboard-copy-success` drive the "Copied!" feedback from CSS / Quark.
 *
 * @summary Copy its own text (or a `target-ref` element's) with `--copy`.
 *
 * @command --copy - Copies the element's text (`innerText`, trimmed), or the
 *   `target-ref` element's: a field's `value`, else its text. Fires
 *   `clipboard-copy-success` or `clipboard-copy-error`. Browsers allow
 *   clipboard writes on secure pages only (HTTPS / localhost), usually
 *   after a user gesture.
 *
 * @example
 * <clipboard-copy id="share">https://example.com/join</clipboard-copy>
 * <button command="--copy" commandfor="share">Copy link</button>
 *
 * @fires clipboard-copy-success - Dispatched after the text is on the
 *   clipboard. `event.detail` is `{ text }`.
 * @fires clipboard-copy-error - Dispatched when `target-ref` matches nothing
 *   or the clipboard is missing or refuses the write (permissions, insecure
 *   page). `event.detail` is `{ error }`.
 * @type ClipboardCopySuccessEvent | ClipboardCopyErrorEvent
 */
export const ClipboardCopy = Neutron({
  tag: "clipboard-copy",
  props: {
    // options
    /**
     * @option
     * Element whose text is copied instead of this one's: a field's `value`
     * (`input`, `textarea`, `select`, `output`), else its text.
     * @values <CSS Selector>
     */
    targetRef: String,
    // state
    /**
     * @state
     * Present once something was copied; stays until a copy fails. Style a
     * lasting check mark with it; the momentary "Copied!" comes from
     * `clipboard-copy-success`.
     */
    didCopy: Boolean,
    /**
     * @state
     * The last copy failed. Cleared by the next successful copy.
     */
    isError: Boolean,
    // private
    _write: Promise,
  },
})
  .onCommand("--copy", (el) => ({ _write: write(el, el.targetRef) }))
  .onPromiseResolved("_write", (_el, result) => ({
    _write: null,
    didCopy: true,
    isError: false,
    emit: ["clipboard-copy-success", { detail: { text: result._write } }],
  }))
  .onPromiseRejected("_write", (_el, result) => {
    KitLogger.error("clipboard-copy", result._write);
    return {
      _write: null,
      didCopy: false,
      isError: true,
      emit: ["clipboard-copy-error", { detail: { error: result._write } }],
    };
  });
