import { functionalMutator } from "../../nucleus";
import { TemplateInclude } from "../template-include";
import { router } from "./router";

const activateCb = TemplateInclude.onPropSetCallbacks.templateRef[0];

export const SpaRoute = TemplateInclude.extend({
  tag: "spa-route",
  props: {
    ...TemplateInclude.config.props,
    route: "string",
    activeUrl: "string",
    resetBackScroll: "boolean",
    preserveForwardScroll: "boolean",
    wentBack: "boolean",
  },
})
  .onConstructed((el) => {
    el.routeChanged = functionalMutator(({ match, back }) => ({
      activeUrl: !!match
        ? location.pathname + location.search + location.hash
        : null,
      wentBack: !!back,
      emit: !!match
        ? [!!back ? "navigated-back" : "navigated-forward"]
        : undefined,
    })).bind(el);
  })
  .onPropSet("route", ({ route, routeChanged, templateRef }) => {
    router.on(route!, routeChanged!);
    return !templateRef && { templateRef: route };
  })
  // TODO: not a huge fan of this design...
  // this reassigns the callback to a different property
  .offPropSet("templateRef", activateCb)
  .onPropSet("activeUrl", activateCb)
  .onPropUnset("activeUrl", () => ({
    replaceChildren: [],
  }))
  .onPropSet(
    "success",
    ({ wentBack, resetBackScroll, preserveForwardScroll }) => {
      console.log(
        { wentBack, resetBackScroll, preserveForwardScroll },
        history.state
      );
      if (wentBack && !resetBackScroll) {
        window.scrollTo(0, history.state?.prevScrollY?.[1] || 0);
      }
      if (!wentBack && !preserveForwardScroll) {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    }
  );
