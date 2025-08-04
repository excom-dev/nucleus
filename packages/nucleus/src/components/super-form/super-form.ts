import {
  bindParamsToString,
  deepMerge,
  jsonToSearchParams,
  mergeSearchParamsIntoUrl,
} from "../../common";
import { FetchElementBase } from "../../common/element-bases/fetch-element-base";
import { formToJson } from "../../common/form";

export const SuperForm = FetchElementBase.extend({
  tag: "super-form",
  props: {
    formElement: "element",
  },
  ["trigger"]: {
    prefixWithTag: true,
  }
})
  .onConnected((el) => ({
    formElement: el.querySelector("form"),
  }))
  .onEvent("submit", (e) => {
    e.preventDefault();
    return {
      emit: ["trigger"],
    };
  })
  .onEvent("trigger", (e) => {
    e.stopPropagation();
    const { currentTarget, detail = {} } = e;
    const form = currentTarget.formElement as HTMLFormElement;
    const json = formToJson(form);
    // TODO: apparently forms don't support anything but GET and POST methods
    // so temporarily changing this to pull attribute instead of prop, which will
    // always be "get" or "post" if unrecognized
    const method = (form.getAttribute("method") || "get").toUpperCase();
    const _url = bindParamsToString(
      detail?.[0] || form.action,
      "param",
      currentTarget.attributes
    );
    const hasBody = method !== "GET";
    const url = hasBody
      ? _url
      : mergeSearchParamsIntoUrl(_url, jsonToSearchParams(json));
    return {
      emit: [
        "load",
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
  });
