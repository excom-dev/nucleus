import { ListenerElementBase } from "@excom-dev/common/element-bases/listener-element-base";
import { selectOne } from "@excom-dev/common/dom";
import { Nucleus } from "@excom-dev/nucleus";

export const DialogAnchor = Nucleus.compose([
  ListenerElementBase,
  Nucleus({
    tag: "dialog-anchor",
    props: {
      // options
      // setting targetRef to a string will cause an event to be dispatched on the element with the matching selector
      // otherwise, the event will emit from self
      targetRef: String,
      targetRoot: String,
      isModal: Boolean,
    },
  }),
])
  .defineMethods({
    actionHandler: (element) => {
      let dialog =
        element.targetRef &&
        selectOne(element.targetRef, {
          root: element.targetRoot || undefined,
          scope: element,
        });
      if (!(dialog instanceof HTMLDialogElement)) {
        dialog = element.closest("dialog");
      }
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
  })
  .onConnected(
    ({ triggerOn, triggerOnLifecycle, handleEvent, isMoving }) =>
      !isMoving &&
      !triggerOn?.length &&
      !triggerOnLifecycle?.length && {
        addListener: ["click", handleEvent],
      }
  );
