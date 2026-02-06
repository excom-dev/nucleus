import { ContentDrawer } from "./content-drawer";
import { ContentDrawerOverlay } from "./content-drawer-overlay";

ContentDrawer.define();
ContentDrawerOverlay.define();

export { ContentDrawer, ContentDrawerOverlay };

declare global {
  type TContentDrawerElement = typeof ContentDrawer.Element;
  type TContentDrawerOverlayElement = typeof ContentDrawerOverlay.Element;
  interface HTMLContentDrawerElement extends TContentDrawerElement {}
  interface HTMLContentDrawerOverlayElement extends TContentDrawerOverlayElement {}
  interface Window {
    HTMLContentDrawerElement: HTMLContentDrawerElement;
    HTMLContentDrawerOverlayElement: HTMLContentDrawerOverlayElement;
  }
  interface HTMLElementTagNameMap {
    "content-drawer": HTMLContentDrawerElement;
    "content-drawer-overlay": HTMLContentDrawerOverlayElement;
  }
}

export type { HTMLContentDrawerElement, HTMLContentDrawerOverlayElement };
