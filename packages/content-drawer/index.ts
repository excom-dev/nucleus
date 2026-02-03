import { ContentDrawer } from "./content-drawer";
import { ContentDrawerOverlay } from "./content-drawer-overlay";

ContentDrawer.define();
ContentDrawerOverlay.define();

export { ContentDrawer, ContentDrawerOverlay };

type ContentDrawerElement = typeof ContentDrawer.Element
type ContentDrawerOverlayElement = typeof ContentDrawerOverlay.Element
export interface HTMLContentDrawerElement extends ContentDrawerElement {}
export interface HTMLContentDrawerOverlayElement extends ContentDrawerOverlayElement {}
declare global {
  interface Window {
    HTMLContentDrawerElement: HTMLContentDrawerElement;
    HTMLContentDrawerOverlayElement: HTMLContentDrawerOverlayElement;
  }
  interface HTMLElementTagNameMap {
    "content-drawer": InstanceType<HTMLContentDrawerElement>;
    "content-drawer-overlay": InstanceType<HTMLContentDrawerOverlayElement>;
  }
}
