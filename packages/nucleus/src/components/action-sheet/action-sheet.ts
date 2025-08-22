import { Nucleus } from "../../nucleus";

export const ActionSheet = Nucleus({
  tag: "action-sheet",
  props: {
    // options
    disappearAfter: Number,
    singletonName: String,
    // options & public state
    isOpen: Number,
    // private state
    timeoutId: Number,
  },
})
  .defineMethods({
    timeoutCallback: () => ({
      isOpen: null,
    }),
    singletonCallback: (element, { detail }: CustomEvent<typeof element>) => {
      if (
        element !== detail &&
        element.singletonName &&
        detail?.singletonName &&
        element.singletonName === detail.singletonName
      ) {
        return {
          isOpen: null,
        };
      }
    },
  })
  .onEvent("action-sheet-open", (_, e) => {
    e.stopPropagation();
    return {
      isOpen: 0,
      ...(e.detail || {}),
    };
  })
  .onEvent("action-sheet-close", (_, e) => {
    e.stopPropagation();
    return {
      isOpen: null,
      ...(e.detail || {}),
    };
  })
  .onEvent("action-sheet-toggle", ({ isOpen }, e) => {
    e.stopPropagation();
    return {
      isOpen: typeof isOpen === "number" ? null : 0,
      ...(e.detail || {}),
    };
  })
  .onPropSet("isOpen", ({ disappearAfter, timeoutCallback }) => {
    if (disappearAfter) {
      return {
        timeoutId: setTimeout(
          timeoutCallback,
          disappearAfter * 1000
        ) as unknown as number,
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
  .onPropChanged("singletonName", ({ singletonName, singletonCallback }) => ({
    toggleBroadcastListeners: [
      ["action-sheet-opened", singletonCallback, !!singletonName],
    ],
  }));
