import { Nucleus } from "../../nucleus";
import * as pathval from "pathval";
import { wrapFetchElement, deepMerge } from "../../common";

export const SuperForm = wrapFetchElement(
  Nucleus({
    tag: "super-form",
    props: {
      // user-controlled (reflect to native form)
      action: "string",
      method: "string",
      enctype: "string",
      target: "string",
      autocomplete: "string",
      novalidate: "boolean",
      navigateSuccess: "string",
      navigateError: "string",
      // user-controlled (custom)
      fetchCacheControl: "string",
      fetchRedirect: "string",
      fetchCredentials: "string",
      submitEvent: "string",
      nocache: "boolean",
      eventsSubmit: "tokens",
      emitsSuccess: "tokens",
      emitsError: "tokens",

      // exposed state
      loading: "boolean",
      success: "boolean",
      error: "boolean",
      data: "object",

      // internal state
      fetchArgs: "object",
      responsePromise: "object",
    },
    mirror: {
      tag: "form",
      props: [
        "action",
        "method",
        "enctype",
        "target",
        "autocomplete",
        "novalidate",
      ],
    },
  })
    .onPropChanged("submitEvent", ({ submitEvent }, { oldValue }) => ({
      ...(submitEvent ? { addListener: [submitEvent, submit] } : {}),
      ...(oldValue ? { removeListener: [oldValue, submit] } : {}),
    }))
    .onEvent("submit", (e) => {
      e.preventDefault();
      // should this stopPropagation?
      return {
        emit: ["super-form-submit"],
      };
    })
    .onEventDefault("super-form-submit", ({ target, detail = {} }) => {
      const { method, fetchCacheControl, fetchRedirect, fetchCredentials } =
        target;
      const fetchArgs = new FormData(target.mirror);
      const formEntries = [...fetchArgs.entries()];
      const formValues = {};
      formEntries.forEach(([key, value]) => {
        pathval.setPathValue(formValues, key, value);
      });
      return {
        emit: [
          "super-form-loading",
          {
            detail: deepMerge(
              {
                method: method ?? "POST",
                headers: {
                  "Content-Type": "application/json",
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
                body: formValues,
              },
              detail || {}
            ),
            bubbles: true,
            composed: true,
            cancelable: true,
          },
        ],
      };
    })

  // // TODO this element is 80% similar to data-fetcher. Should super-form extend data-fetcher?
  // .onEventDefault("super-form-submit", ({ detail }) => ({
  //   loading: true,
  //   success: false,
  //   error: false,
  //   fetchArgs: detail,
  // }))
  // .onPropSet(
  //   ["loading", "fetchArgs"],
  //   ({ loading, action, fetchArgs }) =>
  //     loading &&
  //     fetchArgs &&
  //     action && {
  //       responsePromise: fetch(action, {
  //         ...fetchArgs,
  //         body: JSON.stringify(fetchArgs.body),
  //       }),
  //     }
  // )
  // .onPropSet(
  //   "responsePromise",
  //   async ({ redirectBehavior, responsePromise }) => {
  //     try {
  //       const response = await (responsePromise as Promise<Response>);
  //       if (redirectBehavior && response.redirected) {
  //         // TODO untested block, need max redirect count
  //         if (redirectBehavior === "fetch") {
  //           return {
  //             responsePromise: fetch(response.url),
  //           };
  //         } else if (redirectBehavior === "navigate") {
  //           window.location.href = response.url;
  //         }
  //       } else {
  //         return {
  //           emit: ["super-form-response", { detail: response }],
  //         };
  //       }
  //     } catch (error) {
  //       return { emit: ["super-form-error", { detail: { message: error.message, stack: error.stack } }] };
  //     }
  //   }
  // )
  // .onEventDefault("super-form-response", async ({ detail }) => {
  //   try {
  //     return {
  //       emit: [
  //         detail.status >= 400 ? "super-form-error" : "super-form-success",
  //         {
  //           detail: {
  //             bodyUsed: detail.bodyUsed,
  //             headers: headersToEntries(detail.headers),
  //             ok: detail.ok,
  //             redirected: detail.redirected,
  //             status: detail.status,
  //             statusText: detail.statusText,
  //             type: detail.type,
  //             url: detail.url,
  //             body: detail.headers
  //               .get("content-type")
  //               ?.includes("application/json")
  //               ? await detail.json()
  //               : await detail.text(),
  //           },
  //         },
  //       ],
  //     };
  //   } catch (error) {
  //     return { emit: ["super-form-error", { detail: { message: error.message, stack: error.stack } }] };
  //   }
  // })
  // .onEventDefault("super-form-success", ({ detail }) => ({
  //   loading: false,
  //   success: true,
  //   error: false,
  //   data: detail,
  // }))
  // .onEventDefault("super-form-error", ({ detail }) => ({
  //   loading: false,
  //   success: false,
  //   error: true,
  //   data: detail,
  // }));
);
function submit() {
  return {
    mirror: {
      submit: [],
    },
  };
}

// Control flow - (event), [attribute]
// (submit)
//   (loading)
//       [loading]
//       ![success]
//       ![error]
//       [responsePromise]
//           (response)
//               (success)
//                   [success]
//                   ![loading]
//               (error)
//                   [error]
//                   ![loading]
//            (error)
//                [error]
//                ![loading]
