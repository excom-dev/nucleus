import { Nucleus } from "../../nucleus";


export const PopOver = Nucleus({
  tag: "pop-over",
  props: {
    direction: "string",
  },
})
.onEvent("pop-over-open", (e) => {
  e.stopPropagation();

  return {
      inert: false,
  }
})
.onEvent("pop-over-close", (e) => {
  e.stopPropagation();

  return {
      inert: true,
  }
})
.onEvent("pop-over-toggle", (e) => {
  e.stopPropagation();

  return {
      inert: !e.currentTarget.inert,
  }
})