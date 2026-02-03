import { SuperForm } from "./super-form";

SuperForm.define();

export { SuperForm };

declare global {
  type TSuperFormElement = typeof SuperForm.CustomElement;
  interface HTMLSuperFormElement extends TSuperFormElement {}
  interface Window {
    HTMLSuperFormElement: HTMLSuperFormElement;
  }
  interface HTMLElementTagNameMap {
    "super-form": HTMLSuperFormElement;
  }
}
export type { HTMLSuperFormElement };
