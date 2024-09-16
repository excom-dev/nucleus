import { Nuke } from "../../nucleus";
// import "sass"
// import '../../styles/pokemon-demo.module.scss';

const fetchData = async (url: string, opts: RequestInit) => {
  const response = await fetch(url, opts);
  if (response.status >=400 && response.status < 500) throw new Error("test")
  return response.json();
};

export const DataFetcher = Nuke({
  tag: "data-fetcher",
  props: {
    method: "string",
    url: "string",
    success: "boolean",
    loading: "boolean",
    error: "string",
    nocache: "boolean",
    response: "array",
  },
})
  .onPropSet(
    ["method", "url"],
    ({ method, url, loading }) =>
      method &&
      url &&
      !loading && {
        loading: true,
        success: false,
        error: null,
      }
  )
  .onPropSet("loading", async ({ method, url, nocache }) => {
    try {
      if (!method || !url) throw new Error("Missing method or url");
      const data = await fetchData(url, {
        method: method,
        headers: {
          "Cache-Control": nocache ? "no-cache" : "default",
        },
      });
      return {
        loading: false,
        response: data,
        success: true,
      };
    } catch (e: any) {
      return {
        loading: false,
        error: e.message,
      };
    }
  });
