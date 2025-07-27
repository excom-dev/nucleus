import { ListenerElementBase } from "../../common/element-bases/listener-element-base";
import { selectRef } from "../../common";

export const DialogAnchor = ListenerElementBase.extend({
  tag: "dialog-anchor",
  props: {
    // setting targetRef to a string will cause an event to be dispatched on the element with the matching selector
    // otherwise, the event will emit from self
    targetRef: "string",
    isModal: "boolean",
  },
})
  .onConstructed((element) => ({
    actionHandler: () => {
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
  }))
  .onConnected(
    ({ triggerOn, triggerOnLifecycles, handleEvent }) =>
      !triggerOn.length &&
      !triggerOnLifecycles?.length && {
        addListener: ["click", handleEvent],
      }
  );
