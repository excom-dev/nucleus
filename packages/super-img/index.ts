import { SuperImg } from "./super-img";

SuperImg.define();

export { SuperImg };

declare global {
  type TSuperImgElement = typeof SuperImg.CustomElement;
  interface HTMLSuperImgElement extends TSuperImgElement {}
  interface Window {
    HTMLSuperImgElement: HTMLSuperImgElement;
  }
  interface HTMLElementTagNameMap {
    "super-img": HTMLSuperImgElement;
  }
}
export type { HTMLSuperImgElement };
