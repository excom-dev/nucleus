import { PopOver } from "./pop-over";

PopOver.define();

export { PopOver };

declare global {
  type TPopOverElement = typeof PopOver.CustomElement;
  interface HTMLPopOverElement extends TPopOverElement {}
  interface Window {
    HTMLPopOverElement: HTMLPopOverElement;
  }
  interface HTMLElementTagNameMap {
    "pop-over": HTMLPopOverElement;
  }
}
export type { HTMLPopOverElement };
