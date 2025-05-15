import { EventTrigger } from "../event-trigger/event-trigger";
import { selectRef } from "../../common";

export const DialogAnchor = EventTrigger.extend({
  tag: "dialog-anchor",
  props: {
    triggerOn: "tokens",
    triggerEmits: "tokens",
    selectorFilter: "string",
    keycodeFilter: "tokens",
    targetRef: "string",
    preventDefault: "boolean",
    stopPropagation: "boolean",
    vibrateMs: "number",
    handleEvent: "effector",
    triggerCallback: "effector",
    isModal: "boolean",
  },
});
DialogAnchor.offConstructed(EventTrigger.onConstructedCallbacks[0]);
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
