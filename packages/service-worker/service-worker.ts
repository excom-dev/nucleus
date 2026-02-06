import { Nucleus } from "@excom-dev/nucleus";

const SW_EVENTS = ["message", "messageerror", "controllerchange"];

export const ServiceWorker = Nucleus({
  tag: "service-worker",
  reflectDefaultProps: ["isMounted"],
  props: {
    // options
    relayEvents: DOMTokenList,
    // state
    isReady: Boolean,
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
