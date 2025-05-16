import { SuperForm } from "./super-form";

SuperForm.define();

export { SuperForm };

declare global {
  type HTMLSuperFormElement = typeof SuperForm.Element;
  interface Window {
    HTMLSuperFormElement: HTMLSuperFormElement;
  }
  interface HTMLElementTagNameMap {
    "super-form": HTMLSuperFormElement;
  }
}
export type { HTMLSuperFormElement };
