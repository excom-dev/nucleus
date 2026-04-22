import { ListenableElement } from "@excom-dev/listenable-element";
import { Nucleus } from "@excom-dev/nucleus";
import { selectOne } from "@excom-dev/uikit-utils";

/**
 * Click target that opens or closes a `<dialog>` without any JavaScript.
 * Wrap a button (or any clickable content) in `<dialog-anchor>` and point
 * it at a sibling `<dialog>` via `target-ref`, or let it find the nearest
 * ancestor `<dialog>` automatically.
 *
 * @summary Toggles a `<dialog>` open or closed on click.
 *
 * @example
 * <dialog-anchor target-ref="#confirm" is-modal>
 *   <button>Delete</button>
 * </dialog-anchor>
 * <dialog id="confirm">...</dialog>
 */
export const DialogAnchor = Nucleus.compose([
  ListenableElement,
  Nucleus({
    tag: "dialog-anchor",
    props: {
      /**
       * @option
       * CSS selector for the `<dialog>` to toggle. If omitted, the
       * element toggles the nearest ancestor `<dialog>`.
       */
      targetRef: String,
      /**
       * @option
       * Open the dialog as a modal (blocks the rest of the page) instead
       * of a non-modal popover.
       */
      isModal: Boolean,
    },
  }),
])
  .defineMethods({
    actionHandler: (element) => {
      let dialog =
        element.targetRef &&
        selectOne(element.targetRef, {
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
    ({ listenFor, listenForLifecycle, handleEvent, isMoving }) =>
      !isMoving &&
      !listenFor?.length &&
      !listenForLifecycle?.length && {
        addListener: ["click", handleEvent],
      }
  );
