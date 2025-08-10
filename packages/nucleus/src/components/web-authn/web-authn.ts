import {
  startAuthentication,
  startRegistration,
} from "@simplewebauthn/browser";
import { bindParamsToString, deepMerge } from "../../common";
import { FetchElementBase } from "../../common/element-bases/fetch-element-base";
import { formToJson } from "../../common/form";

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
})
  .onConnected((el) => ({
    formElement: el.querySelector("form"),
  }))
  .onEvent(
    "submit",
    async ({ verifyUrl, initUrl, authType, formElement }, e) => {
      e.preventDefault();
      e.stopPropagation();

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
    }
  )
  .onEvent(
    "trigger",
    ({ attributes, fetchCacheControl, fetchRedirect, fetchCredentials }, e) => {
      e.stopPropagation();
      const { detail = {} } = e;
      const url = bindParamsToString(detail[0], "param", attributes);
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
                  body,
                },
                detail?.[1] || {}
              ),
            ],
          },
        ],
      };
    }
  );
