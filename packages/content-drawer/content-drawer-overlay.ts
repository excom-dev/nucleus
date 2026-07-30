import { Nucleus } from "@excom-dev/nucleus";

/**
 * Click-to-dismiss scrim for a sibling `<content-drawer>`. Place it as the
 * immediate next sibling after `<content-drawer>` under the same parent;
 * clicking it fires `content-drawer-close` at that drawer.
 *
 * @summary Click-to-dismiss overlay — immediate next sibling of `<content-drawer>`.
 */
export const ContentDrawerOverlay = Nucleus({
  tag: "content-drawer-overlay",
  props: {},
}).onEvent("click", ({ parentElement }) => {
  parentElement
    ?.querySelector("content-drawer")
    ?.dispatchEvent(new CustomEvent("content-drawer-close"));
});
