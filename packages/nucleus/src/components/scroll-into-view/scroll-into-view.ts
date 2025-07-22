import { Nucleus } from "../../nucleus";

export const ScrollIntoView = Nucleus({
  tag: "scroll-into-view",
  props: {
    scrollBehavior: { type: "string", defaultValue: "smooth" },
    scrollBlock: { type: "string", defaultValue: "nearest" },
    scrollInline: { type: "string", defaultValue: "nearest" },
    scrollDelay: "number",
    doScroll: "effector",
  },
})
  .onConstructed((element) => ({
    doScroll: () => {
      const _scroll = () =>
        element.scrollIntoView({
          behavior: element.scrollBehavior,
          block: element.scrollBlock,
          inline: element.scrollInline,
        });
      if (typeof element.scrollDelay === "number") {
        setTimeout(_scroll, element.scrollDelay);
      } else {
        requestAnimationFrame(_scroll);
      }
    },
  }))
  .onConnected(() => ({
    doScroll: [],
  }));
