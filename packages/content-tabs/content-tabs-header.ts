import { Nucleus } from "@excom-dev/nucleus";

export const ContentTabsHeader = Nucleus({
  tag: "content-tabs-header",
  props: {
    // hybrid
    isOpen: Boolean,
  },
}).onEvent("click", () => ({ emit: ["content-tabs-header-clicked"] }));
