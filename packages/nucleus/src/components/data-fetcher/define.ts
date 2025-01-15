import { DataFetcher } from "./data-fetcher";

DataFetcher.define();

export { DataFetcher };

declare global {
  type HTMLDataFetcherElement = typeof DataFetcher.Element;
  interface Window {
    HTMLDataFetcherElement: HTMLDataFetcherElement;
  }
  interface HTMLElementTagNameMap {
    "data-fetcher": HTMLDataFetcherElement;
  }
}
export type { HTMLDataFetcherElement };
