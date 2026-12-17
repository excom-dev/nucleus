import { ProviderWebsocket } from "./provider-websocket";

ProviderWebsocket.define();

export { ProviderWebsocket };
export type {
  ProviderWebsocketCloseEvent,
  ProviderWebsocketErrorEvent,
  ProviderWebsocketMessageEvent,
  ProviderWebsocketOpenEvent,
  ProviderWebsocketProvision,
} from "./provider-websocket";

type T_HTMLProviderWebsocketElement = typeof ProviderWebsocket.CustomElement;
declare global {
  interface HTMLProviderWebsocketElement extends T_HTMLProviderWebsocketElement {}
  interface Window {
    HTMLProviderWebsocketElement: HTMLProviderWebsocketElement;
  }
  interface HTMLElementTagNameMap {
    "provider-websocket": HTMLProviderWebsocketElement;
  }
}
export type { HTMLProviderWebsocketElement };
