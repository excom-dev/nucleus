import { DetectVisibility } from "./detect-visibility";

DetectVisibility.define();

export { DetectVisibility };
export type {
  DetectVisibilityChangedEvent,
  DetectVisibilityProvision,
} from "./detect-visibility";

type T_HTMLDetectVisibilityElement = typeof DetectVisibility.CustomElement;
declare global {
  interface HTMLDetectVisibilityElement extends T_HTMLDetectVisibilityElement {}
  interface Window {
    HTMLDetectVisibilityElement: HTMLDetectVisibilityElement;
  }
  interface HTMLElementTagNameMap {
    "detect-visibility": HTMLDetectVisibilityElement;
  }
}
export type { HTMLDetectVisibilityElement };
