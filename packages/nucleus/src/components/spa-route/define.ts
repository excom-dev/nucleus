import { SpaRoute } from "./spa-route";
import { SpaA } from "./spa-a";

SpaRoute.define();
SpaA.define();

export { SpaRoute, SpaA };

declare global {
  type TSpaRouteElement = typeof SpaRoute.Element;
  type TSpaAElement = typeof SpaA.Element;
  interface HTMLSpaRouteElement extends TSpaRouteElement {}
  interface HTMLSpaAElement extends TSpaAElement {}
  interface Window {
    HTMLSpaRouteElement: HTMLSpaRouteElement;
    HTMLSpaAElement: HTMLSpaAElement;
  }
  interface HTMLElementTagNameMap {
    "spa-route": HTMLSpaRouteElement;
    "spa-a": HTMLSpaAElement;
  }
}
export type { HTMLSpaRouteElement, HTMLSpaAElement };
