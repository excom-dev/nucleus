import { ScrollIntoView } from "./scroll-into-view";

ScrollIntoView.define();

export { ScrollIntoView };

declare global {
  type TScrollIntoViewElement = typeof ScrollIntoView.CustomElement;
  interface HTMLScrollIntoViewElement extends TScrollIntoViewElement {}
  interface Window {
    HTMLScrollIntoViewElement: HTMLScrollIntoViewElement;
  }
  interface HTMLElementTagNameMap {
    "scroll-into-view": HTMLScrollIntoViewElement;
  }
}
export type { HTMLScrollIntoViewElement };
