import {
  bindParamsToString,
  deepMerge,
  jsonToSearchParams,
  mergeSearchParamsIntoUrl,
} from "@excom-dev/common";
import { FetchElementBase } from "@excom-dev/common/element-bases/fetch-element-base";
import { formToJson } from "@excom-dev/common/form";
import { Nucleus } from "@excom-dev/nucleus";

export const SuperForm = Nucleus.compose([
  FetchElementBase,
  Nucleus({
    tag: "super-form",
    props: {
      // state
      formElement: HTMLFormElement,
    },
  }),
])
  .onConnected((el) => ({
    formElement: el.querySelector("form"),
  }))
  .onEvent("submit", (_, e) => {
    e.preventDefault();
    return {
      emit: ["trigger"],
    };
  })
  .onEvent(
    "trigger",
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
                    ...(fetchCacheControl && {
                      "Cache-Control": fetchCacheControl,
                    }),
                  },
                  ...(fetchCredentials
                    ? { credentials: fetchCredentials }
                    : { credentials: "include" }),
                  ...(hasBody ? { body: json } : {}),
                  ...(["follow", "error", "manual"].includes(
                    // required to make TS happy... <eyeroll>
                    fetchRedirect as string
                  ) && {
                    redirect: fetchRedirect,
                  }),
                },
                detail?.[1] || {}
              ),
            ],
          },
        ],
      };
    }
  );
