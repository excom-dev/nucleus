import { Nucleus } from "../../nucleus";
import { router } from "./router";

const urlMatchesHref = (url: string, href: string) => {
  const urlObj = new URL(url, location.origin);
  const hrefObj = new URL(href, location.origin);
  return (
    urlObj.pathname === hrefObj.pathname &&
    urlObj.search === hrefObj.search &&
    urlObj.hash === hrefObj.hash
  );
};

export const SpaA = Nucleus({
  tag: "spa-a",
  props: {
    href: "string",
    navigateOn: "tokens",
    vibrateMs: "number",
    isActive: "boolean",
    handleNavigate: "effector",
    routeChanged: "effector",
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
    routeChanged: () => ({
      isActive: urlMatchesHref(window.location.href, element.href!),
    }),
  }))
  .onConnected(({ navigateOn, handleNavigate, href, routeChanged }) => {
    if (href) {
      router.on(href, routeChanged);
    }
    return !navigateOn.length && {
      addListener: ["click", handleNavigate],
    };
  })
  .onDisconnected(({ href, routeChanged }) => {
    router.off(href, routeChanged);
  })
  .onPropChanged("href", ({ href, routeChanged }, { oldValue }) => {
    if (oldValue) {
      router.off(oldValue, routeChanged);
    }
    if (href) {
      router.on(href, routeChanged);
    }
    routeChanged();
  })
  .onPropChanged(
    "navigateOn",
    ({ navigateOn, handleNavigate }, { oldValue }) => [
      {
        removeListeners: oldValue?.length
          ? oldValue.map((k) => [k, handleNavigate])
          : [["click", handleNavigate]],
      },
      {
        addListeners: navigateOn.length
          ? navigateOn.map((k) => [k, handleNavigate])
          : [["click", handleNavigate]],
      },
    ]
  );
