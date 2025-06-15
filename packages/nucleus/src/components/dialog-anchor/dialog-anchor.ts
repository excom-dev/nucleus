import { EventTrigger } from "../event-trigger/event-trigger";
import { selectRef } from "../../common";

export const DialogAnchor = EventTrigger.extend({
  tag: "dialog-anchor",
  props: {
    isModal: "boolean",
    // event trigger props
    triggerOn: "tokens",
    selectorFilter: "tokens",
    keycodeFilter: "tokens",
    pathnameFilter: "tokens",
    targetRef: "string",
    preventDefault: "boolean",
    stopPropagation: "boolean",
    vibrateMs: "number",
    handleEvent: "effector",
    triggerCallback: "effector",
  },
});
// TODO this unregistering is unnecessary, since effector is overridden below
DialogAnchor.offConstructed(EventTrigger.constructedCallbacks[0]);
// @ts-ignore
DialogAnchor.onConstructed((element) => ({
  triggerCallback: () => {
    const dialog =
      selectRef(element, element.targetRef || ":previous") ||
      element.closest("dialog");
    if (dialog instanceof HTMLDialogElement) {
      const isOpen = dialog.open;
      const isModal = element.isModal;
      if (isOpen) {
        dialog.close();
      } else {
        dialog[isModal ? "showModal" : "show"]();
      }
    }
  },
}));
