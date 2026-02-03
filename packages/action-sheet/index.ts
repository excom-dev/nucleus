import { ActionSheet } from "./action-sheet";

ActionSheet.define();

export { ActionSheet };

declare global {
  type TActionSheetElement = typeof ActionSheet.CustomElement;
  interface HTMLActionSheetElement extends TActionSheetElement {}
  interface Window {
    HTMLActionSheetElement: HTMLActionSheetElement;
  }
  interface HTMLElementTagNameMap {
    "action-sheet": HTMLActionSheetElement;
  }
}
export type { HTMLActionSheetElement };