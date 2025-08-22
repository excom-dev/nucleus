import { Nucleus } from "../../nucleus";

export const DataTh = Nucleus({
  tag: "data-th",
  props: {
    // options
    columnType: String,
    // options & public state
    sortBy: String,
  },
})
  .onEvent("click", ({ sortBy }) => ({
    sortBy: sortBy === "asc" ? "desc" : "asc",
  }))
  .onPropSet("sortBy", () => ({
    emit: ["data-th-sort"],
  }));
