import { Nucleus } from "../../nucleus";
import type { DataTh } from "./data-th";
import { replaceNonTemplateChildren, getChildren } from "../../common";

type TDataThElement = typeof DataTh.Element;

const determineSortNumber = (input: number) =>
  input === 0 ? 0 : input > 0 ? 1 : -1;

const SORTER_MAP = {
  asc: {
    string: (a: string, b: string) => a.localeCompare(b),
    number: (a: string, b: string) =>
      determineSortNumber(Number(a) - Number(b)),
    date: (a: string, b: string) =>
      determineSortNumber(new Date(b).getTime() - new Date(a).getTime()),
  },
  desc: {
    string: (a: string, b: string) => b.localeCompare(a),
    number: (a: string, b: string) =>
      determineSortNumber(Number(b) - Number(a)),
    date: (a: string, b: string) =>
      determineSortNumber(new Date(a).getTime() - new Date(b).getTime()),
  },
};

type Directions = keyof typeof SORTER_MAP;
type SortableTypes = keyof typeof SORTER_MAP.asc;

export const DataTable = Nucleus({
  tag: "data-table",
  props: {
    filterValue: "string",
    isFilterCaseSensitive: "boolean",
    activeDataTh: "element",
    dataTbody: "element",
    inputEventHandler: "effector",
  },
})
  .onConstructed(() => ({
    inputEventHandler: (e: InputEvent) => {
      const target = e.target as HTMLInputElement | null;
      return [
        target?.name === "data-table-filter-text" && {
          filterValue: target.value || null,
        },
        target?.name === "data-table-filter-casing" && {
          isFilterCaseSensitive: target?.checked ?? null,
        },
      ];
    },
  }))
  // TODO get rid of this if .onContentReady or .onContentChanged is implemented
  .onConnected((element) => {
    const activeDataTh = element.querySelector(
      "data-th[sort-by]"
    ) as TDataThElement;
    const dataTbody = element.querySelector("data-tbody") as HTMLElement;

    return [
      dataTbody && { dataTbody },
      activeDataTh && { activeDataTh, emit: ["data-table-sort"] },
    ];
  })
  .onEvent("data-th-sort", (e) => {
    e.stopPropagation();
    return {
      activeDataTh: e.target as TDataThElement,
      emit: ["data-table-sort"],
    };
  })
  .onPropChanged("activeDataTh", (_, previous) => {
    previous?.activeDataTh?.removeAttribute("sort-by");
  })
  .onEventDefault("data-table-sort", (e) => {
    const { activeDataTh, dataTbody } = e.target;
    if (!activeDataTh || !dataTbody) return {};
    // Need to use attributes on TH instead of properties because elements may not
    // be connected yet when this sorting logic is run on table.onConnected()
    const sortBy = (activeDataTh.getAttribute("sort-by") ||
      "desc") as Directions;
    const columnType = activeDataTh.getAttribute(
      "column-type"
    ) as SortableTypes;
    // If it's valid to have nested data tables, then selector will need to change
    // to "> data-thead > data-th"
    const sortedIndex = [...activeDataTh.parentElement!.children].indexOf(
      activeDataTh
    );
    // Problem right now is that because data-table isn't a native <table> element, the dome doesn't render a <tbody> element.
    const children = getChildren(dataTbody).otherChildren;
    if (children?.length && columnType) {
      const trs = [...children];
      const sortFn = SORTER_MAP[sortBy][columnType];
      // If needed, consider not resorting the elements, but just using css `order` property
      const resortedTrs = trs.sort((a, b) => {
        const aVal = a?.children?.[sortedIndex]?.textContent?.trim() ?? "";
        const bVal = b?.children?.[sortedIndex]?.textContent?.trim() ?? "";
        return sortFn(aVal, bVal);
      });
      return {
        emit: [
          "data-table-render",
          {
            detail: resortedTrs,
            bubbles: false,
          },
        ],
      };
    }
  })
  .onEventDefault("data-table-render", ({ target, detail }) => {
    replaceNonTemplateChildren(target.dataTbody, detail);
  })
  .onEvent("data-table-export", ({ currentTarget }) => {
    const separator = ",";
    // Select rows from table_id
    const rows = currentTarget.querySelectorAll("data-tr");
    // Construct csv
    const csv = [];
    for (let i = 0; i < rows.length; i++) {
      const row = [],
        cols = rows[i].querySelectorAll(
          "data-td, data-th"
        ) as NodeListOf<HTMLElement> | null;
      for (let j = 0; j < cols.length; j++) {
        // Clean innertext to remove multiple spaces and jumpline (break csv)
        let data = cols[j].innerText
          .replace(/(\r\n|\n|\r)/gm, "")
          .replace(/(\s\s)/gm, " ");
        // Escape double-quote with double-double-quote (see https://stackoverflow.com/questions/17808511/properly-escape-a-double-quote-in-csv)
        data = data.replace(/"/g, '""');
        // Push escaped string
        row.push('"' + data + '"');
      }
      csv.push(row.join(separator));
    }
    const csv_string = csv.join("\n");
    // Download it
    const filename = "export_table_" + new Date().toLocaleDateString() + ".csv";
    const link = document.createElement("a");
    link.style.display = "none";
    link.setAttribute("target", "_blank");
    link.setAttribute(
      "href",
      "data:text/csv;charset=utf-8," + encodeURIComponent(csv_string)
    );
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  })
  // Filtering
  .onEvent("input", (e) => ({
    inputEventHandler: [e],
  }))
  // TODO determine if there is a better way of "portalling" events so this handler - which has a soft dependency on event-trigger (detail.srcEvent) - can be removed.
  // Would be nice to just have th onEvent('input') handler and mock the event from Nucleus
  .onEvent("data-table-filter", (e) => ({
    inputEventHandler: [e.detail?.srcEvent],
  }))
  .onPropChanged(["filterValue", "isFilterCaseSensitive"], (element) => {
    const { filterValue, isFilterCaseSensitive } = element;
    const trs = [
      ...element.querySelectorAll("data-tbody > data-tr"),
    ] as HTMLElement[];
    if (filterValue) {
      trs.forEach((tr) =>
        tr.classList.toggle(
          "hidden",
          !(isFilterCaseSensitive
            ? tr.innerText.replace(/\t/g, " ").includes(filterValue)
            : tr.innerText
                .toLowerCase()
                .replace(/\t/g, " ")
                .includes(filterValue.toLowerCase()))
        )
      );
    } else {
      trs.forEach((tr) => tr.classList.remove("hidden"));
    }
  });
