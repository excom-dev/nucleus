import type { ContentTabsBody } from "./content-tabs-body";
import type { ContentTabsHeader } from "./content-tabs-header";
import { Nucleus } from "@excom-dev/nucleus";

type TContentTabsHeader = typeof ContentTabsHeader.CustomElement;
type TContentTabsBody = typeof ContentTabsBody.CustomElement;

export const ContentTabs = Nucleus({
  tag: "content-tabs",
  props: {
    // options:
    // single (default), multi, toggle
    tabType: String,
  },
}).onEvent("content-tabs-header-clicked", (element, e) => {
  e.stopPropagation();
  const headerToActivate = e.target?.closest(
    "content-tabs-header"
  ) as unknown as TContentTabsHeader;
  if (headerToActivate.parentElement) {
    const allHeaders = [
      ...element.querySelectorAll(
        "content-tabs-header:not(:scope content-tabs content-tabs-header)"
      ),
    ].filter(Boolean) as TContentTabsHeader[];
    const allBodies = [
      ...element.querySelectorAll(
        "content-tabs-body:not(:scope content-tabs content-tabs-body)"
      ),
    ].filter(Boolean) as TContentTabsBody[];
    const indexToActivate = allHeaders.indexOf(headerToActivate);
    const bodyToActivate = allBodies[indexToActivate];
    if ([null, "single", "toggle"].includes(element.tabType)) {
      const headersToDeactivate = allHeaders.filter(
        (child) => child !== headerToActivate
      );
      const bodiesToDeactivate = allBodies.filter(
        (child) => child !== bodyToActivate
      );
      headerToActivate.isOpen =
        element.tabType === "toggle" ? !headerToActivate.isOpen : true;
      bodyToActivate.isOpen =
        element.tabType === "toggle" ? !bodyToActivate.isOpen : true;
      headersToDeactivate.forEach((tab) => (tab.isOpen = false));
      bodiesToDeactivate.forEach((tab) => (tab.isOpen = false));
    } else if (element.tabType === "multi") {
      headerToActivate.isOpen = !headerToActivate.isOpen;
      bodyToActivate.isOpen = !bodyToActivate.isOpen;
    }
  }
});
