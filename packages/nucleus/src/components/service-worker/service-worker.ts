import { Nuke, functionalMutator } from "../../nucleus";

const SW_EVENTS = ["message", "messageerror", "controllerchange"];

export const ServiceWorker = Nuke({
  tag: "service-worker",
  props: {
    isConnected: "boolean",
    isSupported: "boolean",
    isReady: "boolean",
    relayEvents: "tokens",
    swContainer: "object",
    messageCallback: "object",
    readyCallback: "object",
  },
})
  .onConstructed((el) => ({
    messageCallback: functionalMutator((event: MessageEvent) => ({
      emit: [event.type, { detail: event.data }],
    })).bind(el),
    readyCallback: functionalMutator(() => ({
      isReady: true,
    })).bind(el),
  }))
  .onConnected(({ readyCallback }) => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.ready.then(readyCallback);
      return {
        isConnected: true,
        isSupported: true,
        swContainer: navigator.serviceWorker,
      };
    } else {
      return {
        isConnected: true,
      };
    }
  })
  .onPropChanged("relayEvents", (el, { oldValue }) => {
    if (navigator.serviceWorker) {
      const { relayEvents, messageCallback } = el;
      if (oldValue?.length) {
        // clear old events
        oldValue.forEach((eventName) =>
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
    return {
        isConnected: false,
    }
  });
