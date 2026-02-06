import { DataTable } from "./data-table";
import { DataTh } from "./data-th";

DataTable.define();
DataTh.define();

export { DataTable, DataTh };

declare global {
  type TDataTableElement = typeof DataTable.Element;
  type TDataThElement = typeof DataTh.Element;
  interface HTMLDataTableElement extends TDataTableElement {}
  interface HTMLDataThElement extends TDataThElement {}
  interface Window {
    HTMLDataTableElement: HTMLDataTableElement;
    HTMLDataThElement: HTMLDataThElement;
  }
  interface HTMLElementTagNameMap {
    "data-table": HTMLDataTableElement;
    "data-th": HTMLDataThElement;
  }
}
export type { HTMLDataTableElement, HTMLDataThElement };
