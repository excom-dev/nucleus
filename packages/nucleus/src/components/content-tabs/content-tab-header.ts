import { Nucleus } from "../../nucleus";

export const ContentTabHeader = Nucleus({
  tag: "content-tab-header",
  props: {
    active: "boolean",
  },
}).onEvent("click", () => ({ emit: ["content-tab-header-clicked"] }));
