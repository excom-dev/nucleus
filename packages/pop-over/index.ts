import { PopOver } from "./pop-over";

PopOver.define();

export { PopOver };

type T_HTMLPopOverElement = typeof PopOver.CustomElement;
declare global {
  interface HTMLPopOverElement extends T_HTMLPopOverElement {}
  interface Window {
    HTMLPopOverElement: HTMLPopOverElement;
  }
  interface HTMLElementTagNameMap {
    "pop-over": HTMLPopOverElement;
  }
}
export type { HTMLPopOverElement };
