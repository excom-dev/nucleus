import { Nuke } from "../../nucleus";
import type { DataTh } from "./data-th";
import "./data-table.css";

type TDataThElement = ReturnType<(typeof DataTh)["create"]>;

const SORTER_MAP = {
  asc: {
    string: (a: string, b: string) => a.localeCompare(b),
    number: (a: string, b: string) => Number(a) - Number(b),
    date: (a: string, b: string) =>
      new Date(a).getTime() - new Date(b).getTime(),
  },
  desc: {
    string: (a: string, b: string) => b.localeCompare(a),
    number: (a: string, b: string) => Number(b) - Number(a),
    date: (a: string, b: string) =>
      new Date(b).getTime() - new Date(a).getTime(),
  },
};

type Directions = keyof typeof SORTER_MAP;
type SortableTypes = keyof typeof SORTER_MAP.asc;

export const DataTable = Nuke({
  tag: "data-table",
  props: {
    filterValue: "string",
    isFilterCaseSensitive: "boolean",
    dataTh: "element",
    dataTbody: "element",
  },
})
  // TODO get rid of this if .onContentReady or .onContentChanged is implemented
  .onConnected((self) => {
    const dataTh = self.querySelector("data-th[sort-by]") as TDataThElement;
    const dataTbody = self.querySelector("data-tbody") as HTMLElement;
    return {
      dataTh,
      dataTbody,
      ...(dataTh ? { emit: ["data-table-sort"] } : {}),
    };
  })
  .onEvent("data-th-sort", (e) => {
    e.stopPropagation();
    return {
      dataTh: e.target as TDataThElement,
      emit: ["data-table-sort"],
    };
  })
  .onPropChanged("dataTh", (_, { oldValue }) => {
    oldValue?.removeAttribute("sort-by");
  })
  .onEventDefault("data-table-sort", (e) => {
    const { dataTh, dataTbody } = e.target;
    if (!dataTh || !dataTbody) return {};
    // Need to use attributes on TH instead of properties because elements may not
    // be connected yet when this sorting logic is run on table.onConnected()
    const sortBy = (dataTh.getAttribute("sort-by") || "desc") as Directions;
    const type = dataTh.getAttribute("type") as SortableTypes;
    // If it's valid to have nested data tables, then selector will need to change
    // to "> data-thead > data-th"
    const sortedIndex = [...dataTh.parentElement!.children].indexOf(dataTh);
    // Problem right now is that because data-table isn't a native <table> element, the dome doesn't render a <tbody> element.
    if (dataTbody?.children?.length && type) {
      const trs = [...dataTbody.children];
      const sortFn = SORTER_MAP[sortBy][type];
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
            composed: true,
            cancelable: true,
          },
        ],
      };
    }
  })
  .onEventDefault("data-table-render", ({ detail }) => ({
    dataTbody: {
      replaceChildren: detail,
    },
  }))
  .onEvent("data-table-filter", ({ detail }) => ({
    filterValue: detail.value || null,
    isFilterCaseSensitive: detail.value ? detail.caseSensitive : null,
  }))
  .onPropChanged(["filterValue", "isFilterCaseSensitive"], (self) => {
    const { filterValue, isFilterCaseSensitive } = self;
    const trs = [
      ...self.querySelectorAll("data-tbody > data-tr"),
    ] as HTMLElement[];
    if (filterValue) {
      trs.forEach(
        (tr) =>
          (tr.hidden = !(isFilterCaseSensitive
            ? tr.innerText.replace(/\t/g, " ").includes(filterValue)
            : tr.innerText
                .toLowerCase()
                .replace(/\t/g, " ")
                .includes(filterValue.toLowerCase())))
      );
    } else {
      trs.forEach((tr) => (tr.hidden = false));
    }
  });
