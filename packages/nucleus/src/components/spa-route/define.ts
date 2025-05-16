import { SpaRoute } from "./spa-route";
import { SpaA } from "./spa-a";

SpaRoute.define();
SpaA.define();

export { SpaRoute, SpaA };

declare global {
  type HTMLSpaRouteElement = typeof SpaRoute.Element;
  type HTMLSpaAElement = typeof SpaA.Element;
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
