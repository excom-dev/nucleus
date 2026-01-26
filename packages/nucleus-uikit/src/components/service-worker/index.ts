import { ServiceWorker } from "./service-worker";

ServiceWorker.define();

export { ServiceWorker };

declare global {
  type TServiceWorkerElement = typeof ServiceWorker.Element;
  interface HTMLServiceWorkerElement extends TServiceWorkerElement {}
  interface Window {
    HTMLServiceWorkerElement: HTMLServiceWorkerElement;
  }
  interface HTMLElementTagNameMap {
    "service-worker": HTMLServiceWorkerElement;
  }
}
export type { HTMLServiceWorkerElement };
