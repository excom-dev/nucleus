import { Nuke, functionalMutator } from "../../nucleus";

// Ugly syntax until partial type inference is implemented: https://github.com/Microsoft/TypeScript/pull/26349
const CONFIG = {
  tag: "action-sheet",
  props: {
    isOpen: "boolean",
    disappearAfter: "number",
    timeoutId: "number",
    timeoutCallback: "object",
  },
} as const;

export const ActionSheet = Nuke<{ timeoutId: number | null }, typeof CONFIG>(
  CONFIG
)
  .onConstructed((el) => ({
    timeoutCallback: functionalMutator(() => ({
      isOpen: false,
    })).bind(el),
  }))
  .onEvent("action-sheet-open", (e) => {
    e.stopPropagation();
    return {
      isOpen: true,
    };
  })
  .onEvent("action-sheet-close", (e) => {
    e.stopPropagation();
    return {
      isOpen: false,
    };
  })
  .onEvent("action-sheet-toggle", (e) => {
    e.stopPropagation();
    return {
      isOpen: !e.currentTarget.isOpen,
    };
  })
  .onPropSet("isOpen", ({ isOpen, disappearAfter, timeoutCallback }) => {
    if (isOpen && disappearAfter) {
      return {
        timeoutId: setTimeout(timeoutCallback, disappearAfter * 1000),
      };
    }
  })
  .onPropUnset("isOpen", ({ timeoutId }) => {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
    return {
      timeoutId: null,
    };
  });

