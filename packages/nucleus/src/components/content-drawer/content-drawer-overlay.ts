import { Nuke } from "../../nucleus";

export const ContentDrawerOverlay = Nuke({
  tag: "content-drawer-overlay",
  props: {},
}).onEvent("click", (e) => {
  e.currentTarget.previousElementSibling.dispatchEvent(
    new CustomEvent("content-drawer-close")
  );
});
