import { NetworkStatus } from "./network-status";

NetworkStatus.define();

export { NetworkStatus };

declare global {
  type TNetworkStatusElement = typeof NetworkStatus.CustomElement;
  interface HTMLNetworkStatusElement extends TNetworkStatusElement {}
  interface Window {
    HTMLNetworkStatusElement: HTMLNetworkStatusElement;
  }
  interface HTMLElementTagNameMap {
    "network-status": HTMLNetworkStatusElement;
  }
}
export type { HTMLNetworkStatusElement };
