import { ServiceWorker } from "./service-worker";

ServiceWorker.define();

export { ServiceWorker };

declare global {
    type HTMLServiceWorkerElement = ReturnType<
      (typeof ServiceWorker)["create"]
    >;
    interface Window {
      HTMLServiceWorkerElement: HTMLServiceWorkerElement;
    }
    interface HTMLElementTagNameMap {
      "service-worker": HTMLServiceWorkerElement;
    }
  }
  