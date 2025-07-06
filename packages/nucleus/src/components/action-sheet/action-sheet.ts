import { Nucleus } from "../../nucleus";

// Ugly syntax until partial type inference is implemented: https://github.com/Microsoft/TypeScript/pull/26349
const CONFIG = {
  tag: "action-sheet",
  props: {
    isOpen: "boolean",
    disappearAfter: "number",
    timeoutId: "number",
    timeoutCallback: "effector",
    singletonName: "string",
  },
} as const;

export const ActionSheet = Nucleus<{ timeoutId: number | null }, typeof CONFIG>(
  CONFIG
)
  .onConstructed(() => ({
    timeoutCallback: () => ({
      isOpen: false,
    }),
  }))
  .onEvent("action-sheet-open", (_, e) => {
    e.stopPropagation();
    return {
      isOpen: true,
    };
  })
  .onEvent("action-sheet-close", (_, e) => {
    e.stopPropagation();
    return {
      isOpen: false,
    };
  })
  .onEvent("action-sheet-toggle", ({ isOpen }, e) => {
    e.stopPropagation();
    return {
      isOpen: !isOpen,
    };
  })
  .onPropSet("isOpen", ({ isOpen, disappearAfter, timeoutCallback }) => {
    if (isOpen && disappearAfter) {
      return {
        timeoutId: setTimeout(timeoutCallback, disappearAfter * 1000),
      };
    }
  })
  .onPropSet(
    "isOpen",
    (el) =>
      el.singletonName?.length && {
        emit: ["action-sheet-opened"],
        broadcast: ["action-sheet-opened", { detail: el }],
      }
  )
  .onPropUnset("isOpen", ({ timeoutId }) => {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
    return {
      emit: ["action-sheet-closed"],
      timeoutId: null,
    };
  })
  .onBroadcast("action-sheet-opened", (element, { detail }) => {
    if (
      element !== detail &&
      element.singletonName &&
      element.singletonName === detail.singletonName
    ) {
      return {
        isOpen: false,
      };
    }
  });
