import { SuperInput } from "./super-input";

SuperInput.define();

export { SuperInput };

declare global {
  type TSuperInputElement = typeof SuperInput.CustomElement;
  interface HTMLSuperInputElement extends TSuperInputElement {}
  interface Window {
    HTMLSuperInputElement: HTMLSuperInputElement;
  }
  interface HTMLElementTagNameMap {
    "super-input": HTMLSuperInputElement;
  }
}
export type { HTMLSuperInputElement };
