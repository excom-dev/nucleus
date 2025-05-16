import { ServiceWorker } from "./service-worker";

ServiceWorker.define();

export { ServiceWorker };

declare global {
  type HTMLServiceWorkerElement = typeof ServiceWorker.Element;
  interface Window {
    HTMLServiceWorkerElement: HTMLServiceWorkerElement;
  }
  interface HTMLElementTagNameMap {
    "service-worker": HTMLServiceWorkerElement;
  }
}
export type { HTMLServiceWorkerElement };
