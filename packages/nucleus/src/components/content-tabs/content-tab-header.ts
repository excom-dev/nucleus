import { Nucleus } from "../../nucleus";

export const ContentTabHeader = Nucleus({
  tag: "content-tab-header",
  props: {
    // options & public state
    isOpen: Boolean,
  },
}).onEvent("click", () => ({ emit: ["content-tab-header-clicked"] }));
