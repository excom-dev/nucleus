import { Nuke } from "../../nucleus";

export const DialogAnchor = Nuke({
  tag: "dialog-anchor",
  props: {
    targetRef: "string",
    isModal: "boolean",
    vibrate: "number",
  },
}).onEvent("click", ({ currentTarget }) => {
  const targetRef = currentTarget.targetRef;
  const dialog = targetRef
    ? (document.querySelector(targetRef) as HTMLDialogElement)
    : currentTarget.closest("dialog");
  if (dialog) {
    const isOpen = dialog.open;
    const isModal = currentTarget.isModal;
    if (typeof currentTarget.vibrate === "number") {
      navigator.vibrate?.(currentTarget.vibrate || 20);
    }
    if (isOpen) {
      dialog.close();
    } else {
      dialog[isModal ? "showModal" : "show"]();
    }
  }
});

declare global {
  interface HTMLElementTagNameMap {
    "dialog-anchor": typeof DialogAnchor;
  }
  type HTMLDialogAnchor = typeof DialogAnchor;
}
