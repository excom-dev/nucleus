import { ContentDrawer } from "./content-drawer";
import { ContentDrawerOverlay } from "./content-drawer-overlay";

ContentDrawer.define();
ContentDrawerOverlay.define();

export { ContentDrawer, ContentDrawerOverlay };

declare global {
  type HTMLContentDrawerElement = typeof ContentDrawer.Element;
  type HTMLContentDrawerOverlayElement = typeof ContentDrawerOverlay.Element;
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
