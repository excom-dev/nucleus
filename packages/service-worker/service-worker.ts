import { Nucleus } from "@excom-dev/nucleus";

const SW_EVENTS = ["message", "messageerror", "controllerchange"];

/**
 * Observes an already-registered Service Worker. This element does **not**
 * register a Service Worker itself — your app must call
 * `navigator.serviceWorker.register(...)` separately; this element only
 * reports on `navigator.serviceWorker` and, optionally, relays its events
 * onto itself as plain DOM events for Quark / `<event-handler>` to react
 * to.
 *
 * @summary Observes `navigator.serviceWorker` — does not register a SW.
 *
 * @fires message - Relayed verbatim from `navigator.serviceWorker`'s
 *   `message` event when `message` is included in `relay-events`. Not
 *   tag-prefixed. `event.detail` is `event.data` from the original
 *   message.
 * @fires messageerror - Relayed verbatim from `navigator.serviceWorker`'s
 *   `messageerror` event when `messageerror` is included in
 *   `relay-events`. Not tag-prefixed.
 * @fires controllerchange - Relayed verbatim from
 *   `navigator.serviceWorker`'s `controllerchange` event when
 *   `controllerchange` is included in `relay-events`. Not tag-prefixed.
 */
export const ServiceWorker = Nucleus({
  tag: "service-worker",
  reflectDefaultProps: ["isMounted"],
  props: {
    // options
    /**
     * @option
     * Space-separated `navigator.serviceWorker` events to relay onto this
     * element. Bare attribute (no value) relays all three. Event names
     * are relayed as-is — not prefixed with the tag.
     * @values message | messageerror | controllerchange
     */
    relayEvents: DOMTokenList,
    // state
    /**
     * @state
     * `navigator.serviceWorker.ready` has resolved — an active worker is
     * controlling the page.
     */
    isReady: Boolean,
    /**
     * @state
     * The Service Worker API is available (`'serviceWorker' in
     * navigator`).
     */
    isSupported: Boolean,
    // private
    swContainer: Object as unknown as typeof ServiceWorkerContainer,
  },
})
  .defineMethods({
    messageCallback: (_, event: MessageEvent) => ({
      emit: [event.type, { detail: event.data }],
    }),
    readyCallback: () => ({
      isReady: true,
    }),
  })
  .onConnected(({ readyCallback, isMoving }) => {
    if (isMoving) return;
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.ready.then(readyCallback);
      return {
        isSupported: true,
        swContainer: navigator.serviceWorker,
      };
    }
  })
  .onPropChanged(
    "relayEvents",
    ({ relayEvents, messageCallback }, previous) => {
      if (navigator.serviceWorker) {
        previous?.relayEvents?.forEach((eventName) =>
          navigator.serviceWorker.removeEventListener(
            eventName,
            messageCallback
          )
        );
        if (!relayEvents) {
          SW_EVENTS.forEach((eventName) =>
            navigator.serviceWorker.removeEventListener(
              eventName,
              messageCallback
            )
          );
        } else {
          // add new events
          // default existing attribute with no value to all events
          const events = relayEvents?.length > 0 ? relayEvents : SW_EVENTS;
          events.forEach((eventName) =>
            navigator.serviceWorker.addEventListener(eventName, messageCallback)
          );
        }
      }
    }
  )
  // TODO re-listen to events if element is disconnected then reconnected
  .onDisconnected(({ messageCallback, isMoving }) => {
    if (isMoving) return;
    // cleans up event listeners
    if (navigator.serviceWorker) {
      SW_EVENTS.forEach((eventName) =>
        navigator.serviceWorker.removeEventListener(eventName, messageCallback)
      );
    }
  });
