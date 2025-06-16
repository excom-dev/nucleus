import { Nucleus } from "../../nucleus";

export const ListenerElementSuperClass = Nucleus({
  tag: "noop-tag",
  props: {
    // used by subclasses
    triggerOn: "tokens",
    selectorFilter: "tokens",
    keycodeFilter: "tokens",
    pathnameFilter: "tokens",
    preventDefault: "boolean",
    stopPropagation: "boolean",
    vibrateMs: "number",
    handleEvent: "effector",
    triggerCallback: "effector",
  },
});
ListenerElementSuperClass.onConstructed((element) => ({
  handleEvent: (e: Event) => {
    const { preventDefault, stopPropagation, vibrateMs } = element;
    if (
      matchesKeycode(element, e) &&
      matchesSelector(element, e) &&
      matchesPathname(element)
    ) {
      if (preventDefault) {
        e.preventDefault();
      }
      if (stopPropagation) {
        e.stopPropagation();
      }
      // Used as both boolean and number. If attr is used as boolean,
      // it will default to 20, since NucleusCore processes [vibrate=""] as 0.
      if (typeof vibrateMs === "number") {
        navigator.vibrate?.(vibrateMs || 20);
      }
      return {
        triggerCallback: [e],
      };
    }
  },
}))
  .onConnected(
    ({ triggerOn, handleEvent }) =>
      !triggerOn.length && {
        addListener: ["click", handleEvent],
      }
  )
  .onPropChanged("triggerOn", ({ triggerOn, handleEvent }, { oldValue }) => [
    {
      removeListeners: oldValue?.length
        ? oldValue.map((k) => [k, handleEvent])
        : [["click", handleEvent]],
    },
    {
      addListeners: triggerOn.length
        ? triggerOn.map((k) => [k, handleEvent])
        : [["click", handleEvent]],
    },
    // releasePointerCapture: [2],
    // xyz: [1, 2, 3],
    // test: "1"
  ]);

type Element = (typeof ListenerElementSuperClass)["Element"];
function matchesKeycode(element: Element, e: Event) {
  return (
    !element.keycodeFilter?.length ||
    element.keycodeFilter.includes((e as KeyboardEvent).key?.toLowerCase())
  );
}

function matchesSelector(element: Element, e: Event) {
  return (
    !element.selectorFilter?.length ||
    element.selectorFilter.some((s) => (e.target as HTMLElement).matches(s))
  );
}

function matchesPathname(element: Element) {
  return (
    !element.pathnameFilter?.length ||
    element.pathnameFilter.includes(location.pathname)
  );
}
