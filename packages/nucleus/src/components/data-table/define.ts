import { DataTable } from "./data-table";
import { DataTh } from "./data-th";
import { DataTableFilter } from "./data-table-filter";

DataTable.define();
DataTh.define();
DataTableFilter.define();

export { DataTable, DataTh, DataTableFilter };

declare global {
  type TDataTableElement = typeof DataTable.Element;
  type TDataThElement = typeof DataTh.Element;
  type TDataTableFilterElement = typeof DataTableFilter.Element;
  interface HTMLDataTableElement extends TDataTableElement {}
  interface HTMLDataThElement extends TDataThElement {}
  interface HTMLDataTableFilterElement extends TDataTableFilterElement {}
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
