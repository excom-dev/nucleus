import { ContentTabs } from "./content-tabs";
import { ContentTabBody } from "./content-tab-body";
import { ContentTabHeader } from "./content-tab-header";

ContentTabs.define();
ContentTabBody.define();
ContentTabHeader.define();

export { ContentTabs, ContentTabBody, ContentTabHeader };

declare global {
  type TContentTabsElement = typeof ContentTabs.Element;
  type TContentTabBodyElement = typeof ContentTabBody.Element;
  type TContentTabHeaderElement = typeof ContentTabHeader.Element;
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
