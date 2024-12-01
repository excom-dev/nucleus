import { Nucleus } from "../../nucleus";
import { router } from "./router";

export const SpaA = Nucleus({
  tag: "spa-a",
  props: {
    href: "string",
    navigateOn: "string",
    vibrate: "number",
  },
})
  .onConnected(({ navigateOn }) => ({
    addEventListener: [navigateOn ?? "click", navigateHandler!],
  }))
  .onPropChanged("navigateOn", ({ navigateOn }, { oldValue }) => ({
    removeEventListener: [oldValue ?? "click", navigateHandler!],
    addEventListener: [navigateOn ?? "click", navigateHandler!],
  }));

// TODO typing
function navigateHandler({ currentTarget }: { currentTarget: any }) {
  if (typeof currentTarget.vibrate === "number") {
    navigator.vibrate?.(currentTarget.vibrate || 20);
  }
  router.pushState(currentTarget.href);
}
