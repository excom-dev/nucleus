import { Nucleus } from "../../nucleus";

export const DataTh = Nucleus({
  tag: "data-th",
  props: {
    sortBy: String,
    columnType: String,
  },
})
  .onEvent("click", ({ sortBy }) => ({
    sortBy: sortBy === "asc" ? "desc" : "asc",
  }))
  .onPropSet("sortBy", () => ({
    emit: ["data-th-sort"],
  }));
