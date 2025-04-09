import { Nucleus } from "../../nucleus";
import * as pathval from "pathval";
import { wrapFetchElement, deepMerge } from "../../common";

function parseValue(input, key, value) {
  if (input) {
    if (input.type === "number") {
      return Number(value);
    }
    if (input.type === "checkbox") {
      return input.value === "on" || input.value;
    }
    if (input.type === "radio") {
      return input.checked ? value : null;
    }
    return value;
  }
  return value;
}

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
      const formData = new FormData(target.mirror);
      const formEntries = [...formData.entries()];
      const json = {};
      const arrayPaths = {};
      formEntries.forEach(([key, value]) => {
        if (key.includes("[]")) {
          if (!isNaN(arrayPaths[key])) {
            arrayPaths[key] += 1;
          } else {
            arrayPaths[key] = 0;
          }
          const arrayKey = key.replace("[]", `[${arrayPaths[key]}]`);
          const parsedValue = parseValue(
            [...target.querySelectorAll(`[name="${key}"]`)].filter(
              (i) => i?.value === value
            ),
            key,
            value
          );
          pathval.setPathValue(json, arrayKey, parsedValue);
        } else {
          const parsedValue = parseValue(
            target.querySelector(`[name="${key}"]`),
            key,
            value
          );
          pathval.setPathValue(json, key, parsedValue);
        }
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
                body: json,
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
