import { Nucleus } from "../../nucleus";

export const ScrollIntoView = Nucleus({
  tag: "scroll-into-view",
  props: {
    scrollBehavior: { type: "string", defaultValue: "smooth" },
    scrollBlock: { type: "string", defaultValue: "nearest" },
    scrollInline: { type: "string", defaultValue: "nearest" },
  },
}).onConnected(({ scrollBehavior, scrollBlock, scrollInline }) => ({
  scrollIntoView: [
    {
      behavior: scrollBehavior,
      block: scrollBlock,
      inline: scrollInline,
    },
  ],
}));
