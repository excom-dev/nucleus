import { DialogAnchor } from "./dialog-anchor";

DialogAnchor.define();

export { DialogAnchor };

declare global {
  type TDialogAnchorElement = typeof DialogAnchor.CustomElement;
  interface HTMLDialogAnchorElement extends TDialogAnchorElement {}
  interface Window {
    HTMLDialogAnchorElement: HTMLDialogAnchorElement;
  }
  interface HTMLElementTagNameMap {
    "dialog-anchor": HTMLDialogAnchorElement;
  }
}
export type { HTMLDialogAnchorElement };
