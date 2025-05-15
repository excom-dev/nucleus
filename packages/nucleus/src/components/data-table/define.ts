import { DataTable } from "./data-table";
import { DataTh } from "./data-th";
import { DataTableFilter } from "./data-table-filter";

DataTable.define();
DataTh.define();
DataTableFilter.define();

export { DataTable, DataTh, DataTableFilter };

declare global {
  type HTMLDataTableElement = typeof DataTable.Element;
  type HTMLDataThElement = typeof DataTh.Element;
  type HTMLDataTableFilterElement = typeof DataTableFilter.Element;
  interface Window {
    HTMLDataTableElement: HTMLDataTableElement;
    HTMLDataThElement: HTMLDataThElement;
    HTMLDataTableFilterElement: HTMLDataTableFilterElement;
  }
  interface HTMLElementTagNameMap {
    "data-table": HTMLDataTableElement;
    "data-th": HTMLDataThElement;
    "data-table-filter": HTMLDataTableFilterElement;
  }
}
export type {
  HTMLDataTableElement,
  HTMLDataThElement,
  HTMLDataTableFilterElement,
};
