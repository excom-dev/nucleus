import { ContentTabs } from "./content-tabs";
import { ContentTabBody } from "./content-tab-body";
import { ContentTabHeader } from "./content-tab-header";

ContentTabs.define();
ContentTabBody.define();
ContentTabHeader.define();

export { ContentTabs, ContentTabBody, ContentTabHeader };

declare global {
  type HTMLContentTabsElement = typeof ContentTabs.Element;
  type HTMLContentTabBodyElement = typeof ContentTabBody.Element;
  type HTMLContentTabHeaderElement = typeof ContentTabHeader.Element;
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
