import { ContentTabs } from "./content-tabs";
import { ContentTabBody } from "./content-tab-body";
import { ContentTabHeader } from "./content-tab-header";

ContentTabs.define();
ContentTabBody.define();
ContentTabHeader.define();

export { ContentTabs, ContentTabBody, ContentTabHeader };

declare global {
  type TContentTabsElement = typeof ContentTabs.CustomElement;
  type TContentTabBodyElement = typeof ContentTabBody.CustomElement;
  type TContentTabHeaderElement = typeof ContentTabHeader.CustomElement;
  interface HTMLContentTabsElement extends TContentTabsElement {}
  interface HTMLContentTabBodyElement extends TContentTabBodyElement {}
  interface HTMLContentTabHeaderElement extends TContentTabHeaderElement {}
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
