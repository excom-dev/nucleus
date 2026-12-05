/**
 * `@excom/nucleus-kit/server`: the Nucleus Kit for prerendering in Node. Every
 * `index` export except the elements that read the device or the person, hold
 * a live connection or wait on an image, which must never upgrade on the
 * server, plus the hooks run around each page: a complete `entry` for
 * `@excom/nucleus-ssr`. Not for the browser.
 */
export * from "@excom/clipboard-copy";
export * from "@excom/content-carousel";
export * from "@excom/content-drawer";
export * from "@excom/content-tabs";
export * from "@excom/data-table";
export * from "@excom/dialog-anchor";
export * from "@excom/dismiss-watcher";
export * from "@excom/dom-observer";
export * from "@excom/event-handler";
export * from "@excom/include-content";
export { KitLogger } from "@excom/kit-logger";
export * from "@excom/neutron";
export * from "@excom/provider-fetch";
export * from "@excom/quark";
export * from "@excom/quark-sheet";
export { settle } from "@excom/quark-sheet/server";
export * from "@excom/scroll-into-view";
export * from "@excom/spa-route";
export { afterRender, beforeRender } from "@excom/spa-route/server";
export * from "@excom/super-form";
export * from "@excom/super-input";

/**
 * Tags of the elements left out of this entry. A prerenderer asserts none is
 * defined once its entry has loaded.
 */
export const SERVER_EXCLUDED_TAGS: readonly string[] = [
  "detect-browser",
  "detect-features",
  "detect-media",
  "detect-permission",
  "detect-visibility",
  "gesture-handler",
  "network-status",
  "provider-geolocation",
  "provider-orientation",
  "provider-sse",
  "provider-storage",
  "provider-websocket",
  "service-worker",
  "super-img",
  "web-authn",
];
