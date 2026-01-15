import { Nucleus } from "@excom-dev/nucleus";

export const DataTh = Nucleus({
  tag: "data-th",
  props: {
    // options
    columnType: String,
    // hybrid
    sortBy: String,
  },
})
  .onEvent("click", ({ sortBy }) => ({
    sortBy: sortBy === "asc" ? "desc" : "asc",
  }))
  .onPropSet("sortBy", () => ({
    emit: ["data-th-sort"],
  }));
