import { ProviderSse } from "./provider-sse";

ProviderSse.define();

export { ProviderSse };
export type {
  ProviderSseErrorEvent,
  ProviderSseMessageEvent,
  ProviderSseOpenEvent,
  ProviderSseProvision,
} from "./provider-sse";

type T_HTMLProviderSseElement = typeof ProviderSse.CustomElement;
declare global {
  interface HTMLProviderSseElement extends T_HTMLProviderSseElement {}
  interface Window {
    HTMLProviderSseElement: HTMLProviderSseElement;
  }
  interface HTMLElementTagNameMap {
    "provider-sse": HTMLProviderSseElement;
  }
}
export type { HTMLProviderSseElement };
