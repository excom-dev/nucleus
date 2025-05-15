import { ActionSheet } from "./action-sheet";

ActionSheet.define();

export { ActionSheet };

declare global {
  type HTMLActionSheetElement = typeof ActionSheet.Element;
  interface Window {
    HTMLActionSheetElement: HTMLActionSheetElement;
  }
  interface HTMLElementTagNameMap {
    "action-sheet": HTMLActionSheetElement;
  }
}
export type { HTMLActionSheetElement };