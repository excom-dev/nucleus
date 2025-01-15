import { Nucleus } from "../../nucleus";
import { router } from "./router";

export const SpaA = Nucleus({
  tag: "spa-a",
  props: {
    href: "string",
    navigateOn: "string",
    vibrateMs: "number",
    handleNavigate: "effector",
  },
})
  .onConstructed((element) => ({
    handleNavigate: () => {
      const { href, vibrateMs } = element;
      if (typeof vibrateMs === "number") {
        navigator.vibrate?.(vibrateMs || 20);
      }
      router.pushState(href);
    },
  }))
  .onConnected(({ navigateOn, handleNavigate }) => ({
    addEventListener: [navigateOn ?? "click", handleNavigate!],
  }))
  .onPropChanged(
    "navigateOn",
    ({ navigateOn, handleNavigate }, { oldValue }) => [
      { removeEventListener: [oldValue ?? "click", handleNavigate!] },
      { addEventListener: [navigateOn ?? "click", handleNavigate!] },
    ]
  );
