import { QuarkSheet } from "./quark-sheet";

QuarkSheet.define();

export { QuarkSheet };


declare global {
  type HTMLQuarkSheetElement = typeof QuarkSheet.Element;
  interface Window {
    HTMLQuarkSheetElement: HTMLQuarkSheetElement;
  }
  interface HTMLElementTagNameMap {
    "quark-sheet": HTMLQuarkSheetElement;
  }
}
export type { HTMLQuarkSheetElement };
