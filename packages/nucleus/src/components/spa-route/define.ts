import { SpaManager } from "./spa-manager";
import { SpaRoute } from "./spa-route";
import { SpaA } from "./spa-a";

SpaManager.define();
SpaRoute.define();
SpaA.define();

export { SpaManager, SpaRoute, SpaA };

declare global {
  type TSpaManagerElement = typeof SpaManager.Element;
  type TSpaRouteElement = typeof SpaRoute.Element;
  type TSpaAElement = typeof SpaA.Element;

  interface HTMLSpaManagerElement extends TSpaManagerElement {}
  interface HTMLSpaRouteElement extends TSpaRouteElement {}
  interface HTMLSpaAElement extends TSpaAElement {}
  interface Window {
    HTMLSpaManagerElement: HTMLSpaManagerElement;
    HTMLSpaRouteElement: HTMLSpaRouteElement;
    HTMLSpaAElement: HTMLSpaAElement;
  }
  interface HTMLElementTagNameMap {
    "spa-manager": HTMLSpaManagerElement;
    "spa-route": HTMLSpaRouteElement;
    "spa-a": HTMLSpaAElement;
  }
}
export type { HTMLSpaManagerElement, HTMLSpaRouteElement, HTMLSpaAElement };
