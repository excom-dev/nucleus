import { Nucleus } from "@excom-dev/nucleus";
import type { ContentTabHeader } from "./content-tab-header";
import type { ContentTabBody } from "./content-tab-body";

type TContentTabHeader = InstanceType<typeof ContentTabHeader.CustomElement>;
type TContentTabBody = InstanceType<typeof ContentTabBody.CustomElement>;

export const ContentTabs = Nucleus({
  tag: "content-tabs",
  props: {
    // options
    multiTab: Boolean,
  },
}).onEvent("content-tab-header-clicked", ({ multiTab }, e) => {
  e.stopPropagation();
  const headerToActivate = e.target?.closest(
    "content-tab-header",
  ) as unknown as TContentTabHeader;
  if (headerToActivate.parentElement) {
    const allChildren = [...headerToActivate.parentElement.children] as Array<
      TContentTabHeader | TContentTabBody
    >;
    const allHeaders = allChildren.filter(
      (child) => child.tagName === "CONTENT-TAB-HEADER",
    );
    const allBodies = allChildren.filter(
      (child) => child.tagName === "CONTENT-TAB-BODY",
    );
    const indexToActivate = allHeaders.indexOf(headerToActivate);
    const bodyToActivate = allBodies[indexToActivate];
    if (multiTab) {
      headerToActivate.isOpen = !headerToActivate.isOpen;
      bodyToActivate.isOpen = !bodyToActivate.isOpen;
    } else {
      const headersToDeactivate = allHeaders.filter(
        (child) => child !== headerToActivate,
      );
      const bodiesToDeactivate = allBodies.filter(
        (child) => child !== bodyToActivate,
      );
      headerToActivate.isOpen = true;
      bodyToActivate.isOpen = true;
      headersToDeactivate.forEach((tab) => (tab.isOpen = false));
      bodiesToDeactivate.forEach((tab) => (tab.isOpen = false));
    }
  }
});
