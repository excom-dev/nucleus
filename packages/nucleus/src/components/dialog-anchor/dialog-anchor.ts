import { Nucleus } from "../../nucleus";

export const DialogAnchor = Nucleus({
  tag: "dialog-anchor",
  props: {
    targetRef: "string",
    isModal: "boolean",
    vibrateMs: "number",
  },
}).onEvent("click", ({ currentTarget }) => {
  const targetRef = currentTarget.targetRef;
  const previousElement = currentTarget.previousElementSibling;
  const dialog = targetRef
    ? document.querySelector(targetRef)
    : previousElement?.nodeName === "DIALOG"
    ? previousElement
    : currentTarget.closest("dialog");
  if (dialog instanceof HTMLDialogElement) {
    const isOpen = dialog.open;
    const isModal = currentTarget.isModal;
    if (typeof currentTarget.vibrateMs === "number") {
      navigator.vibrate?.(currentTarget.vibrateMs || 20);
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
