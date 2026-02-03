import { ContentTabs } from "./content-tabs";
import { ContentTabBody } from "./content-tab-body";
import { ContentTabHeader } from "./content-tab-header";

ContentTabs.define();
ContentTabBody.define();
ContentTabHeader.define();

export { ContentTabs, ContentTabBody, ContentTabHeader };

type T_HTMLContentTabsElement = typeof ContentTabs.CustomElement
type T_HTMLContentTabBodyElement = typeof ContentTabBody.CustomElement
type T_HTMLContentTabHeaderElement = typeof ContentTabHeader.CustomElement
declare global {
  interface HTMLContentTabsElement extends T_HTMLContentTabsElement {}
  interface HTMLContentTabBodyElement extends T_HTMLContentTabBodyElement {}
  interface HTMLContentTabHeaderElement extends T_HTMLContentTabHeaderElement {}
  interface Window {
    HTMLContentTabsElement: HTMLContentTabsElement;
    HTMLContentTabBodyElement: HTMLContentTabBodyElement;
    HTMLContentTabHeaderElement: HTMLContentTabHeaderElement;
  }
  interface HTMLElementTagNameMap {
    "content-tabs": HTMLContentTabsElement;
    "content-tab-body": HTMLContentTabBodyElement;
    "content-tab-header": HTMLContentTabHeaderElement;
  }
}
export type { HTMLContentTabsElement, HTMLContentTabBodyElement, HTMLContentTabHeaderElement };
