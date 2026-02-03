import { ContentDrawer } from "./content-drawer";
import { ContentDrawerOverlay } from "./content-drawer-overlay";

ContentDrawer.define();
ContentDrawerOverlay.define();

export { ContentDrawer, ContentDrawerOverlay };

type T_HTMLContentDrawerElement = typeof ContentDrawer.CustomElement
type T_HTMLContentDrawerOverlayElement = typeof ContentDrawerOverlay.CustomElement
export interface HTMLContentDrawerElement extends T_HTMLContentDrawerElement {}
export interface HTMLContentDrawerOverlayElement extends T_HTMLContentDrawerOverlayElement {}
declare global {
  interface Window {
    HTMLContentDrawerElement: HTMLContentDrawerElement;
    HTMLContentDrawerOverlayElement: HTMLContentDrawerOverlayElement;
  }
  interface HTMLElementTagNameMap {
    "content-drawer": HTMLContentDrawerElement;
    "content-drawer-overlay": HTMLContentDrawerOverlayElement;
  }
}
