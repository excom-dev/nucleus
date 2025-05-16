import { PopOver } from "./pop-over";

PopOver.define();

export { PopOver };

declare global {
  type HTMLPopOverElement = typeof PopOver.Element;
  interface Window {
    HTMLPopOverElement: HTMLPopOverElement;
  }
  interface HTMLElementTagNameMap {
    "pop-over": HTMLPopOverElement;
  }
}
export type { HTMLPopOverElement };
