import { Nucleus } from "../../nucleus";

export const ActionSheet = Nucleus({
  tag: "action-sheet",
  props: {
    isOpen: "boolean",
    disappearAfter: "number",
    timeoutId: "number",
    timeoutCallback: "effector",
    singletonName: "string",
    singletonCallback: "effector",
  },
})
  .onConstructed((element) => ({
    timeoutCallback: () => ({
      isOpen: false,
    }),
    singletonCallback: ({ detail }) => {
      if (
        element !== detail &&
        element.singletonName &&
        element.singletonName === detail.singletonName
      ) {
        return {
          isOpen: false,
        };
      }
    },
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
