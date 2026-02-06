import { ActionSheet } from "./action-sheet";

ActionSheet.define();

export { ActionSheet };

type T_HTMLActionSheetElement = typeof ActionSheet.CustomElement;
declare global {
  interface HTMLActionSheetElement extends T_HTMLActionSheetElement {}
  interface Window {
    HTMLActionSheetElement: HTMLActionSheetElement;
  }
  interface HTMLElementTagNameMap {
    "action-sheet": HTMLActionSheetElement;
  }
}
export type { HTMLActionSheetElement };
