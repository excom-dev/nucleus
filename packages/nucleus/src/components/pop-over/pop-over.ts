import { Nucleus } from "../../nucleus";

export const PopOver = Nucleus({
  tag: "pop-over",
  props: {
    anchorSide: "string",
    isOpen: "boolean",
  },
})
  .onEvent("pop-over-open", (e) => {
    e.stopPropagation();
    return {
      isOpen: true,
    };
  })
  .onEvent("pop-over-close", (e) => {
    e.stopPropagation();
    return {
      isOpen: false,
    };
  })
  .onEvent("pop-over-toggle", (e) => {
    e.stopPropagation();
    return {
      isOpen: !e.currentTarget.isOpen,
    };
  });
