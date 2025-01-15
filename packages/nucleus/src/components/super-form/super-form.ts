import { Nucleus } from "../../nucleus";
import * as pathval from "pathval";
import { wrapFetchElement, deepMerge } from "../../common";

function parseValue(target, key, value) {
  const input = target.querySelector(`[name="${key}"]`);
  if (input) {
    if (input.type === "number") {
      return Number(value);
    }
    if (input.type === "checkbox") {
      return input.checked;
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
      const formValues = {};
      formEntries.forEach(([key, value]) => {
        const parsedValue = parseValue(target, key, value);
        pathval.setPathValue(formValues, key, parsedValue);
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
