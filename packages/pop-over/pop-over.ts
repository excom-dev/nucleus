import { Nucleus } from "@excom-dev/nucleus";

export const PopOver = Nucleus({
  tag: "pop-over",
  props: {
    // options
    anchorSide: String,
    // hybrid
    isOpen: Boolean,
  },
})
  .onEvent("pop-over-open", (_, e) => {
    e.stopPropagation();
    return {
      isOpen: true,
    };
  })
  .onEvent("pop-over-close", (_, e) => {
    e.stopPropagation();
    return {
      isOpen: false,
    };
  })
  .onEvent("pop-over-toggle", ({ isOpen }, e) => {
    e.stopPropagation();
    return {
      isOpen: !isOpen,
    };
  });
