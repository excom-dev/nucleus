import {
  bindParamsToString,
  deepMerge,
  jsonToSearchParams,
  mergeSearchParamsIntoUrl,
} from "../../common";
import { FetchElementBase } from "../../common/element-bases/fetch-element-base";
import { formToJson } from "./utils";

export const SuperForm = FetchElementBase.extend({
  tag: "super-form",
  props: {
    formElement: "element",
  },
})
  .onConnected((el) => ({
    formElement: el.querySelector("form"),
  }))
  .onEvent("submit", (_, e) => {
    e.preventDefault();
    return {
      emit: ["super-form-trigger"],
    };
  })
  .onEvent(
    "super-form-trigger",
    (
      {
        formElement,
        attributes,
        fetchCacheControl,
        fetchRedirect,
        fetchCredentials,
      },
      e
    ) => {
      e.stopPropagation();
      const { detail = {} } = e;
      const form = formElement as HTMLFormElement;
      const json = formToJson(form);
      // TODO: apparently forms don't support anything but GET and POST methods
      // so temporarily changing this to pull attribute instead of prop, which will
      // always be "get" or "post" if unrecognized
      const method = (form.getAttribute("method") || "get").toUpperCase();
      const _url = bindParamsToString(
        detail?.[0] || form.action,
        "param",
        attributes
      );
      const hasBody = method !== "GET";
      const url = hasBody
        ? _url
        : mergeSearchParamsIntoUrl(_url, jsonToSearchParams(json));
      return {
        emit: [
          "super-form-load",
          {
            detail: [
              // TODO need to merge query params if there are existing ones
              url,
              deepMerge(
                {
                  method,
                  headers: {
                    Accept: "application/json",
                    "Content-Type": "application/json",
                    ...(fetchCacheControl && {
                      "Cache-Control": fetchCacheControl,
                    }),
                  },
                  ...(["follow", "error", "manual"].includes(
                    // required to make TS happy... <eyeroll>
                    fetchRedirect as string
                  ) && {
                    redirect: fetchRedirect,
                  }),
                  ...(fetchCredentials
                    ? { credentials: fetchCredentials }
                    : { credentials: "include" }),
                  ...(hasBody ? { body: json } : {}),
                },
                detail?.[1] || {}
              ),
            ],
          },
        ],
      };
    }
  );
