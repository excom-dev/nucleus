import { QuarkSheet } from "./quark-sheet";

QuarkSheet.define();

export { QuarkSheet };


declare global {
  type TQuarkSheetElement = typeof QuarkSheet.CustomElement;
  interface HTMLQuarkSheetElement extends TQuarkSheetElement {}
  interface Window {
    HTMLQuarkSheetElement: HTMLQuarkSheetElement;
  }
  interface HTMLElementTagNameMap {
    "quark-sheet": HTMLQuarkSheetElement;
  }
}
export type { HTMLQuarkSheetElement };
