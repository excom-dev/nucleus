import { deepMerge } from "@excom-dev/common";
import { bindParamsToString } from "@excom-dev/common/dom";

import { FetchElementBase } from "@excom-dev/common/element-bases/fetch-element-base";
import { Nucleus } from "@excom-dev/nucleus";

export const ProviderFetch = Nucleus.compose([
  FetchElementBase,
  Nucleus({
    tag: "provider-fetch",
    props: {
      // options
      apiUrl: String,
      apiMethod: String,
      isPaused: Boolean,
    },
  }),
])
  .onPropChanged(
    ["apiUrl", "isPaused"],
    ({ apiUrl, isPaused }) =>
      apiUrl &&
      !isPaused && {
        emit: ["trigger"],
      }
  )
  // structuring this element's event lifecycle like this
  // allows for firing the trigger event with fetch args
  // and catching the load event and modifying the
  // identically-structured fetch args after their defaults
  // have already been built
  .onEvent(
    "trigger",
    (
      {
        apiUrl,
        attributes,
        apiMethod,
        fetchCacheControl,
        fetchRedirect,
        fetchCredentials,
      },
      e
    ) => {
      e.stopPropagation();
      const { detail } = e;
      const url = detail?.[0] || apiUrl;
      return (
        url && {
          emit: [
            "load",
            {
              detail: [
                bindParamsToString(url, "param", attributes),
                deepMerge(
                  {
                    method: (apiMethod ?? "GET").toUpperCase(),
                    headers: {
                      Accept: "application/json",
                      ...(fetchCacheControl && {
                        "Cache-Control": fetchCacheControl,
                      }),
                    },
                    ...(["follow", "error", "manual"].includes(
                      fetchRedirect as string
                    ) && {
                      redirect: fetchRedirect,
                    }),
                    ...(fetchCredentials
                      ? { credentials: fetchCredentials }
                      : { credentials: "include" }),
                  },
                  detail?.[1] || {}
                ),
              ],
            },
          ],
        }
      );
    }
  );
