import { Nucleus } from "../../nucleus";
import type { ContentTabHeader } from "./content-tab-header";
import type { ContentTabBody } from "./content-tab-body";

type HeaderInstance = ReturnType<(typeof ContentTabHeader)["create"]>;
type BodyInstance = ReturnType<(typeof ContentTabBody)["create"]>;

export const ContentTabs = Nucleus({
  tag: "content-tabs",
  props: {
    multiTab: "boolean",
  },
}).onEvent("content-tab-header-clicked", (e) => {
  e.stopPropagation();
  const contentTabs = e.currentTarget;
  const headerToActivate = (e.target! as HTMLElement).closest(
    "content-tab-header"
  ) as HeaderInstance;
  if (headerToActivate.parentElement) {
    const allChildren = [...headerToActivate.parentElement.children] as Array<
      HeaderInstance | BodyInstance
    >;
    const allHeaders = allChildren.filter(
      (child) => child.tagName === "CONTENT-TAB-HEADER"
    );
    const allBodies = allChildren.filter(
      (child) => child.tagName === "CONTENT-TAB-BODY"
    );
    const indexToActivate = allHeaders.indexOf(headerToActivate);
    const bodyToActivate = allBodies[indexToActivate];
    if (contentTabs.multiTab) {
      headerToActivate.active = !headerToActivate.active;
      bodyToActivate.active = !bodyToActivate.active;
    } else {
      const headersToDeactivate = allHeaders.filter(
        (child) => child !== headerToActivate
      );
      const bodiesToDeactivate = allBodies.filter(
        (child) => child !== bodyToActivate
      );
      headerToActivate.active = true;
      bodyToActivate.active = true;
      headersToDeactivate.forEach((tab) => (tab.active = false));
      bodiesToDeactivate.forEach((tab) => (tab.active = false));
    }
  }
});

/*
// config
{
  tag: "content-tabs",
  shadow: "open",
  props: {},
}

// return 
root: {
    innerHTML: `
      <slot name="header"></slot>
      <slot name="body"></slot>
    `,
  },
*/
