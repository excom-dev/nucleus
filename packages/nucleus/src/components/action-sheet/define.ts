import { ActionSheet } from "./action-sheet";

ActionSheet.define();

export { ActionSheet };

declare global {
  type HTMLActionSheetElement = ReturnType<(typeof ActionSheet)["create"]>;
  interface Window {
    HTMLActionSheetElement: HTMLActionSheetElement;
  }
  interface HTMLElementTagNameMap {
    "action-sheet": HTMLActionSheetElement;
  }
}
