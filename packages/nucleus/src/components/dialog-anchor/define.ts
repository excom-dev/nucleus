import { DialogAnchor } from "./dialog-anchor";

DialogAnchor.define();

export { DialogAnchor };

declare global {
  type HTMLDialogAnchorElement = typeof DialogAnchor.Element;
  interface Window {
    HTMLDialogAnchorElement: HTMLDialogAnchorElement;
  }
  interface HTMLElementTagNameMap {
    "dialog-anchor": HTMLDialogAnchorElement;
  }
}
export type { HTMLDialogAnchorElement };
