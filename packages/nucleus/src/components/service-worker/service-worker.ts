import { Nucleus } from "../../nucleus";

const SW_EVENTS = ["message", "messageerror", "controllerchange"];

export const ServiceWorker = Nucleus({
  tag: "service-worker",
  reflectDefaultProps: ["didOnConnected"],
  props: {
    isSupported: "boolean",
    isReady: "boolean",
    relayEvents: "tokens",
    swContainer: "object",
    messageCallback: "effector",
    readyCallback: "effector",
  },
})
  .onConstructed(() => ({
    messageCallback: (event: MessageEvent) => ({
      emit: [event.type, { detail: event.data }],
    }),
    readyCallback: () => ({
      isReady: true,
    }),
  }))
  .onConnected(({ readyCallback }) => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.ready.then(readyCallback);
      return {
        isSupported: true,
        swContainer: navigator.serviceWorker,
      };
    }
  })
  .onPropChanged("relayEvents", (el, previous) => {
    if (navigator.serviceWorker) {
      const { relayEvents, messageCallback } = el;
      if (previous?.relayEvents) {
        // clear old events
        previous.relayEvents.forEach((eventName) =>
          navigator.serviceWorker.removeEventListener(
            eventName,
            messageCallback
          )
        );
      }
      if (el.hasAttribute("relay-events")) {
        // add new events
        // default existing attribute with no value to all events
        const events = relayEvents.length ? relayEvents : SW_EVENTS;
        events.forEach((eventName) =>
          navigator.serviceWorker.addEventListener(eventName, messageCallback)
        );
      } else {
        // remove all events if attribute is removed
        SW_EVENTS.forEach((eventName) =>
          navigator.serviceWorker.removeEventListener(
            eventName,
            messageCallback
          )
        );
      }
    }
  })
  // TODO re-listen to events if element is disconnected then reconnected
  .onDisconnected(({ messageCallback }) => {
    // cleans up event listeners
    if (navigator.serviceWorker) {
      SW_EVENTS.forEach((eventName) =>
        navigator.serviceWorker.removeEventListener(eventName, messageCallback)
      );
    }
  });
