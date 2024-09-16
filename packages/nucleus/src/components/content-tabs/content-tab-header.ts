import { Nuke } from "../../nucleus";

export const ContentTabHeader = Nuke({
  tag: "content-tab-header",
  props: {
    active: "boolean",
  },
}).onEvent("click", () => ({ emit: ["content-tab-header-clicked"] }));
