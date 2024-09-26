import { functionalMutator } from "../../nucleus";
import { TemplateInclude } from "../template-include";
import { router } from "./router";

const activateCb = TemplateInclude.onPropSetCallbacks.templateRef[0];

const Transition = {
  firstLoad: true,
  unrender: null,
  render: null,
  queue: (step, callback) => {
    Transition[step] = callback;
    if (Transition.render && Transition.unrender) {
      const { unrender, render } = Transition;
      const tsn = transitionHelper({
        updateDOM() {
          unrender();
          render();
        },
      });
      Transition.unrender = null;
      Transition.render = null;
      return tsn.ready.then(() => {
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
    }
  },
};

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
    Transition.queue("unrender", () => el.replaceChildren());
    return {
      success: false,
      loading: false,
      error: null,
    };
  })
  .onEvent("template-include-insert", async (e) => {
    const { currentTarget, detail } = e;
    if (Transition.firstLoad) {
      Transition.firstLoad = false;
    } else {
      e.preventDefault();
      Transition.queue("render", () =>
        currentTarget.replaceChildren(...detail)
      );
    }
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
