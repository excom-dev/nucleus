import { Nucleus } from "@excom-dev/nucleus";

export const ContentTabHeader = Nucleus({
  tag: "content-tab-header",
  props: {
    // hybrid
    isOpen: Boolean,
  },
}).onEvent("click", () => ({ emit: ["content-tab-header-clicked"] }));
