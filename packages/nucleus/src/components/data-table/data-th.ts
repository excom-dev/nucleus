import { Nucleus } from "../../nucleus";

export const DataTh = Nucleus({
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
