import { Nuke } from "../../nucleus";
import { wrapFetchElement } from "../../common";

export const DataFetcher = wrapFetchElement(
  Nuke({
    tag: "data-fetcher",
    props: {
      // user-controlled
      action: "string",
      method: "string",
      fetchCacheControl: "string",
      fetchRedirect: "string",
      fetchCredentials: "string",
      navigateSuccess: "string",
      navigateError: "string",

      // exposed state
      success: "boolean",
      loading: "boolean",
      error: "boolean",
      data: "object",

      // internal state
      fetchArgs: "object",
      responsePromise: "object",
    },
  }).onPropSet(
    "action",
    ({
      method,
      action,
      loading,
      fetchCacheControl,
      fetchRedirect,
      fetchCredentials,
    }) =>
      action &&
      !loading && {
        emit: [
          "data-fetcher-submit",
          {
            detail: {
              method: method ?? "GET",
              headers: {
                Accept: "application/json",
                ...(fetchCacheControl && {
                  "Cache-Control": fetchCacheControl,
                }),
              },
              ...(["follow", "error", "manual"].includes(fetchRedirect) && {
                redirect: fetchRedirect,
              }),
              ...(fetchCredentials
                ? { credentials: fetchCredentials }
                : { credentials: "include" }),
            },
            bubbles: true,
            composed: true,
            cancelable: true,
          },
        ],
      }
  )
);
