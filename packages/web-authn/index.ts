import { WebAuthn } from "./web-authn";

WebAuthn.define();

export { WebAuthn };

declare global {
  type TWebAuthnElement = typeof WebAuthn.CustomElement;
  interface HTMLWebAuthnElement extends TWebAuthnElement {}
  interface Window {
    HTMLWebAuthnElement: HTMLWebAuthnElement;
  }
  interface HTMLElementTagNameMap {
    "web-authn": HTMLWebAuthnElement;
  }
}
export type { HTMLWebAuthnElement }; 