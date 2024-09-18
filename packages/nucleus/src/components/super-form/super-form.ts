import { EmitArgs, Nuke } from "../../nucleus";
import pathval from "pathval/pathval";

export const SuperForm = Nuke({
  tag: "super-form",
  props: {
    payload: "object",
    loading: "boolean",
    success: "boolean",
    error: "string",
    submitEvent: "string",
    response: "object",
    responsePromise: "object",
    // native form attrs
    action: "string",
    method: "string",
    enctype: "string",
    target: "string",
    autocomplete: "string",
    novalidate: "boolean",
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
    // e.stopPropagation();
    const form = e.target as HTMLFormElement;
    const superForm = e.currentTarget;
    const payload = new FormData(form);
    const formEntries = [...payload.entries()];
    const formValues = {};
    formEntries.forEach(([key, value]) => {
      pathval.setPathValue(formValues, key, value);
    });
    return {
      emit: [
        "super-form-submit",
        { detail: formValues, bubbles: true, composed: true, cancelable: true },
      ],
    };
  })
  .onEventDefault("super-form-submit", ({ detail }) => ({
    loading: true,
    success: false,
    error: null,
    payload: detail,
  }))
  .onPropSet(
    ["loading", "payload"],
    ({ loading, action, method, payload }) =>
      loading &&
      payload &&
      action && {
        responsePromise: fetch(action, {
          method: method ?? "POST",
          body: JSON.stringify(payload),
        }),
      }
  )
  .onPropSet("responsePromise", async ({ responsePromise }) => {
    try {
      const response = await (responsePromise as Promise<Response>);
      return {
        emit: [
          "super-form-success",
          {
            detail: response.headers
              .get("content-type")
              ?.includes("application/json")
              ? await response.json()
              : await response.text(),
          },
        ],
      };
    } catch (error) {
      return { emit: ["super-form-error", { detail: error }] };
    }
  })
  .onEventDefault("super-form-success", ({ detail }) => ({
    loading: false,
    success: true,
    error: null,
    response: detail,
  }))
  .onEventDefault("super-form-error", ({ detail }) => ({
    loading: false,
    success: false,
    error: detail,
  }));

function submit() {
  return {
    mirror: {
      submit: []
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
//           (success)
//               [success]
//               ![loading]
//           (error)
//               [error]
//               ![loading]
