import { ClipboardCopy } from "./clipboard-copy";

ClipboardCopy.define();

export { ClipboardCopy };
export type {
  ClipboardCopyErrorEvent,
  ClipboardCopySuccessEvent,
} from "./clipboard-copy";

type T_HTMLClipboardCopyElement = typeof ClipboardCopy.CustomElement;
declare global {
  interface HTMLClipboardCopyElement extends T_HTMLClipboardCopyElement {}
  interface Window {
    HTMLClipboardCopyElement: HTMLClipboardCopyElement;
  }
  interface HTMLElementTagNameMap {
    "clipboard-copy": HTMLClipboardCopyElement;
  }
}
export type { HTMLClipboardCopyElement };
