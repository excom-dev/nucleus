import {
  bindParamsToString,
  deepMerge,
  jsonToSearchParams,
  mergeSearchParamsIntoUrl,
} from "../../common";
import { FetchElementBase } from "../../common/element-bases/fetch-element-base";
import { formToJson } from "../../common/form";
import {
  startRegistration,
  startAuthentication,
} from "@simplewebauthn/browser";

export const WebAuthn = FetchElementBase.extend({
  tag: "web-authn",
  props: {
    // "register" or "authenticate"
    authType: "string",
    // url to fetch verification information from, for either register or authenticate
    initUrl: "string",
    // url to send verification information to, for either register or authenticate
    verifyUrl: "string",
    formElement: "element",
  },
  ["trigger"]: {
    prefixWithTag: true,
  },
})
  .onConnected((el) => ({
    formElement: el.querySelector("form"),
  }))
  .onEvent("submit", async (e) => {
    e.preventDefault();
    e.stopPropagation();
    const { currentTarget } = e;
    const { verifyUrl, initUrl, authType, formElement } = currentTarget;

    if (!verifyUrl || !initUrl || !authType || !formElement) {
      console.error("Missing required attributes for WebAuthn");
      return;
    }

    try {
      // 1. Call the initUrl endpoint to get the options
      const response = await fetch(initUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(formToJson(formElement)),
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch options: ${response.statusText}`);
      }

      const options = await response.json();

      let payload;
      if (authType === "register") {
        payload = await startRegistration({ optionsJSON: options });
      } else if (authType === "authenticate") {
        payload = await startAuthentication({ optionsJSON: options });
      } else {
        throw new Error(
          `Invalid authType: ${authType}. Must be 'register' or 'authenticate'`
        );
      }

      return {
        emit: ["trigger", { detail: [verifyUrl, payload] }],
      };
    } catch (error) {
      console.error("WebAuthn error:", error);
      return {
        emit: [
          "error",
          {
            detail: {
              message:
                error instanceof Error
                  ? error.message
                  : "WebAuthn operation failed",
            },
          },
        ],
      };
    }
  })
  .onEvent("trigger", (e) => {
    e.stopPropagation();
    const { currentTarget, detail = {} } = e;
    const url = bindParamsToString(
      detail[0],
      "param",
      currentTarget.attributes
    );
    const body = detail[1];
    return {
      emit: [
        "load",
        {
          detail: [
            url,
            deepMerge(
              {
                method: "POST",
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
                body,
              },
              detail?.[1] || {}
            ),
          ],
        },
      ],
    };
  });
