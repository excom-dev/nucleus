import { Nucleus } from "../../nucleus";
import { wrapFetchElement, deepMerge } from "../../common";
import { formToJson, jsonToQueryParams } from "./utils";

export const SuperForm = Nucleus({
  tag: "super-form",
  props: {
    // user-controlled (custom)
    fetchCacheControl: "string",
    fetchRedirect: "string",
    fetchCredentials: "string",
    cancelRequest: "effector",

    // exposed state
    isLoading: "boolean",
    isSuccess: "boolean",
    isError: "boolean",
    data: "object",

    // internal state
    fetchPromise: "object",
    formElement: "element",
  },
});

wrapFetchElement(
  SuperForm.onConnected((el) => ({
    formElement: el.querySelector("form"),
  }))
    .onEvent("submit", (e) => {
      e.preventDefault();
      return {
        emit: ["super-form-trigger"],
      };
    })
    .onEvent("super-form-trigger", (e) => {
      e.stopPropagation();
      const { currentTarget, detail = {} } = e;
      const form = currentTarget.formElement as HTMLFormElement;
      const json = formToJson(form);
      // TODO: apparently forms don't support anything but GET and POST methods
      // so temporarily changing this to pull attribute instead of prop, which will
      // always be "get" or "post" if unrecognized
      const method = (form.getAttribute('method') || "get").toUpperCase();
      const url = detail?.[0] || form.action;
      const hasBody = method !== "GET";
      return {
        emit: [
          "super-form-submit",
          {
            detail: [
              // TODO need to merge query params if there are existing ones
              hasBody ? url : `${url}?${jsonToQueryParams(json)}`,
              deepMerge(
                {
                  method,
                  headers: {
                    Accept: "application/json",
                    "Content-Type": "application/json",
                    ...(currentTarget.fetchCacheControl && {
                      "Cache-Control": currentTarget.fetchCacheControl,
                    }),
                  },
                  ...(["follow", "error", "manual"].includes(
                    // required to make TS happy... <eyeroll>
                    currentTarget.fetchRedirect as string
                  ) && {
                    redirect: currentTarget.fetchRedirect,
                  }),
                  ...(currentTarget.fetchCredentials
                    ? { credentials: currentTarget.fetchCredentials }
                    : { credentials: "include" }),
                  ...(hasBody ? { body: json } : {}),
                },
                detail?.[1] || {}
              ),
            ],
          },
        ],
      };
    })
);
