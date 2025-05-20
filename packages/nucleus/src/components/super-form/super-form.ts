import { Nucleus } from "../../nucleus";
import { wrapFetchElement, deepMerge } from "../../common";
import { formToJson } from "./utils";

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
    .onEvent("submit", (e) => {
      e.preventDefault();
      return {
        emit: ["super-form-trigger"],
      };
    })
    .onEvent("super-form-trigger", (e) => {
      e.stopPropagation();
      const { currentTarget, detail = {} } = e;
      const json = formToJson(currentTarget.mirror);
      return {
        emit: [
          "super-form-submit",
          {
            detail: [
              detail?.[0] || currentTarget.action,
              deepMerge(
                {
                  method: currentTarget.method ?? "POST",
                  headers: {
                    Accept: "application/json",
                    "Content-Type": "application/json",
                    ...(currentTarget.fetchCacheControl && {
                      "Cache-Control": currentTarget.fetchCacheControl,
                    }),
                  },
                  ...(["follow", "error", "manual"].includes(
                    currentTarget.fetchRedirect
                  ) && {
                    redirect: currentTarget.fetchRedirect,
                  }),
                  ...(currentTarget.fetchCredentials
                    ? { credentials: currentTarget.fetchCredentials }
                    : { credentials: "include" }),
                  body: json,
                },
                detail?.[1] || {}
              ),
            ],
          },
        ],
      };
    })
);

