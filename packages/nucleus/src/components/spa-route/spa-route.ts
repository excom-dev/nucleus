import { functionalMutator } from "../../nucleus";
import { TemplateInclude } from "../template-include";
import { router } from "./router";

const activateCb = TemplateInclude.onPropSetCallbacks.templateRef[0];

// TODO replace this with built-in Nucleus pub sub implementation, where you can return state
const PubSubChannels = new Set();
const PubSub = {
  on: function (type: string, listener: EventListener) {
    PubSubChannels.add({ type, listener });
  },
  off: function (type: string, listener: EventListener) {
    PubSubChannels.delete({ type, listener });
  },
  emit: function (type: string, detail: any) {
    PubSubChannels.forEach(({ type: t, listener }) => {
      if (t === type) {
        listener(new CustomEvent(type, { detail }));
      }
    });
  },
};
// Wrap PubSub in promises
const PubSubPromise = {
  on: (type: string) => new Promise((resolve) => PubSub.on(type, resolve)),
  emit: (type: string, detail: any) => PubSub.emit(type, detail),
};
// PubSub.on("route-unrendered", (e) => {
//   const RenderPromise = PubSubPromise.on("route-rendered");
//   document.startViewTransition(async () => {
//     const el = await RenderPromise;
//     return el;
//   });
// });
const wait = ms => new Promise(r => setTimeout(r, ms));

const Transition = {
  stepQueue: [],
  queue: (step, callback) => {
    Transition.stepQueue[step] = callback;
    return Transition;
  },
  execute: () => {
    const queue = Transition.stepQueue
    const t = document.startViewTransition(() => {
      console.log("triggering queue", queue);
      return Promise.all(queue.map((callback) => callback()));
    });
    Transition.stepQueue = [];
    return t;
  },
};
window._Transition = Transition;
PubSub.on("route-unrendered", (e) => {
  console.log("route-unrendered", e.detail.route, e);
  const RenderPromise = PubSubPromise.on("route-rendered");
  const transition = transitionHelper({
    async updateDOM() {
      e.detail.replaceChildren();
      const r = await RenderPromise;
      const rr = await r.detail.templatePromise;
      console.log("route-rendered", r.detail.route, e);
      return rr;
    },
  });
  transition.ready.then(() => {
    const x = innerWidth / 2;
    const y = innerHeight / 2;
    const endRadius = Math.hypot(
      Math.max(x, innerWidth - x),
      Math.max(y, innerHeight - y)
    );
    document.documentElement.animate(
      [
        { clipPath: `circle(0 at ${x}px ${y}px)` },
        { clipPath: `circle(${endRadius}px at ${x}px ${y}px)` },
      ],
      {
        duration: 500,
        easing: "ease-in",
        pseudoElement: "::view-transition-new(root)",
      }
    );
  });
});

export const SpaRoute = TemplateInclude.extend({
  tag: "spa-route",
  props: {
    templateRef: "string",
    success: "boolean",
    loading: "boolean",
    error: "string",
    route: "string",
    activeUrl: "string",
    resetBackScroll: "boolean",
    preserveForwardScroll: "boolean",
    wentBack: "boolean",
    routeChanged: "object",
    router: "object",
    templatePromise: "object",
  },
})
  .onConstructed((el) => ({
    routeChanged: functionalMutator(({ match, back }) => ({
      activeUrl: !!match
        ? location.pathname + location.search + location.hash
        : null,
      wentBack: !!back,
      emit: !!match
        ? [!!back ? "navigated-back" : "navigated-forward"]
        : undefined,
    })).bind(el),
    router,
  }))
  .onPropSet("route", ({ route, routeChanged, templateRef }) => {
    router.on(route!, routeChanged!);
    return !templateRef && { templateRef: route };
  })
  // TODO: not a huge fan of this design...
  // this reassigns the callback to a different property
  .offPropSet("templateRef", activateCb)
  .onPropSet("activeUrl", activateCb)
  .onPropUnset("activeUrl", (el) => {
    // Transition.queue(0, () => el.replaceChildren());
    PubSub.emit("route-unrendered", el);
    // return {
    //   replaceChildren: [],
    // };
    return {
      success: false,
      loading: false,
      error: null
    }
  }).onPropSet("templatePromise", async (el) => {
    PubSub.emit("route-rendered", el);
    // Transition.queue(1, async () => await el.templatePromise)
    //   .execute()
    //   .ready.then(() => {
    //     const x = innerWidth / 2;
    //     const y = innerHeight / 2;
    //     const endRadius = Math.hypot(
    //       Math.max(x, innerWidth - x),
    //       Math.max(y, innerHeight - y)
    //     );
    //     document.documentElement.animate(
    //       [
    //         { clipPath: `circle(0 at ${x}px ${y}px)` },
    //         { clipPath: `circle(${endRadius}px at ${x}px ${y}px)` },
    //       ],
    //       {
    //         duration: 500,
    //         easing: "ease-in",
    //         pseudoElement: "::view-transition-new(root)",
    //       }
    //     );
    //   });
  })
  .onPropSet("success", (el) => {
    const { wentBack, resetBackScroll, preserveForwardScroll } = el;
    if (wentBack && !resetBackScroll) {
      window.scrollTo(0, history.state?.prevScrollY?.[1] || 0);
    }
    if (!wentBack && !preserveForwardScroll) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  });

function transitionHelper({
  skipTransition = false,
  classNames = "",
  updateDOM,
}) {
  if (skipTransition || !document.startViewTransition) {
    const updateCallbackDone = Promise.resolve(updateDOM()).then(
      () => undefined
    );

    return {
      ready: Promise.reject(Error("View transitions unsupported")),
      domUpdated: updateCallbackDone,
      updateCallbackDone,
      finished: updateCallbackDone,
    };
  }

  const classNamesArray = classNames.split(/\s+/g).filter(Boolean);

  document.documentElement.classList.add(...classNamesArray);

  const transition = document.startViewTransition(updateDOM);

  transition.finished.finally(() =>
    document.documentElement.classList.remove(...classNamesArray)
  );

  return transition;
}
