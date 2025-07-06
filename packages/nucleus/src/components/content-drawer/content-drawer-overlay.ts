import { Nucleus } from "../../nucleus";

export const ContentDrawerOverlay = Nucleus({
  tag: "content-drawer-overlay",
  props: {},
}).onEvent("click", ({ parentElement }) => {
  parentElement
    ?.querySelector("content-drawer")
    ?.dispatchEvent(new CustomEvent("content-drawer-close"));
});
