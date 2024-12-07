import { Nucleus } from "../../nucleus";

export const DialogAnchor = Nucleus({
  tag: "dialog-anchor",
  props: {
    targetRef: "string",
    isModal: "boolean",
    vibrate: "number",
  },
}).onEvent("click", ({ currentTarget }) => {
  const targetRef = currentTarget.targetRef;
  const nextElement = currentTarget.nextElementSibling;
  const dialog = targetRef
    ? document.querySelector(targetRef)
    : nextElement?.nodeName === "DIALOG"
    ? nextElement
    : currentTarget.closest("dialog");
  if (dialog instanceof HTMLDialogElement) {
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
