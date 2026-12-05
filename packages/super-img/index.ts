import { SuperImg } from "./super-img";

SuperImg.define();

export { SuperImg };
export type {
  SuperImgErrorEvent,
  SuperImgErrorProvision,
  SuperImgLoadingEvent,
  SuperImgProvision,
  SuperImgSuccessEvent,
  SuperImgSuccessProvision,
} from "./super-img";

type T_HTMLSuperImgElement = typeof SuperImg.CustomElement;
declare global {
  interface HTMLSuperImgElement extends T_HTMLSuperImgElement {}
  interface Window {
    HTMLSuperImgElement: HTMLSuperImgElement;
  }
  interface HTMLElementTagNameMap {
    "super-img": HTMLSuperImgElement;
  }
}
export type { HTMLSuperImgElement };
