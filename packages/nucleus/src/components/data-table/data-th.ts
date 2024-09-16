import { Nuke } from "../../nucleus";

export const DataTh = Nuke({
  tag: "data-th",
  props: {
    sortBy: "string",
    type: "string",
  },
}).onEvent("click", ({ currentTarget }) => ({
  sortBy: currentTarget.sortBy === "asc" ? "desc" : "asc",
})).onPropSet("sortBy", () => ({
  emit: ["data-th-sort"],
}));
