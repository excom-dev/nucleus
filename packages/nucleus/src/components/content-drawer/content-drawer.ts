import { Nuke } from "../../nucleus";

export const ContentDrawer = Nuke({
  tag: "content-drawer",
  props: {
    open: "boolean",
    direction: "string",
  },
})
  // when drawer is connected but no direction is set, assume right and calculate variables
  .onConnected(
    ({ direction }) =>
      !direction && {
        emit: ["content-drawer-calc-size"],
      }
  )
  .onPropSet("direction", () => ({
    emit: ["content-drawer-calc-size"],
  }))
  .onEvent("content-drawer-close", (e) => {
    e.stopPropagation();
    return {
      open: false,
    };
  })
  .onEvent("content-drawer-open", (e) => {
    e.stopPropagation();
    return {
      open: true,
    };
  })
  .onEvent("content-drawer-toggle", (e) => {
    e.stopPropagation();
    return {
      open: !e.currentTarget.open,
    };
  })
  .onEventDefault("content-drawer-calc-size", (e) => {
    const { direction, clientWidth, clientHeight } = e.target;
    const topBottom = ["top", "bottom"].includes(direction || "right");
    return {
      style: {
        [topBottom ? "--content-drawer-height" : "--content-drawer-width"]:
          topBottom ? clientHeight + "px" : clientWidth + "px",
      },
    };
  });
