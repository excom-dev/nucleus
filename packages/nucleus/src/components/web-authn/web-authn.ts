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
    // url to fetch verification information from, for either register or authenticate
    optionsUrl: "string",
    // "register" or "authenticate"
    verifyAction: "string",
    // url to send verification information to, for either register or authenticate
    verifyUrl: "string",
    formElement: "element",
    optionsPromise: "promise",
  },
})
  .onConnected((el) => ({
    formElement: el.querySelector("form"),
  }))
  .onEvent(
    "submit",
    ({ verifyUrl, optionsUrl, verifyAction, formElement }, e) => {
      e.preventDefault();
      e.stopPropagation();

      if (!verifyUrl || !optionsUrl || !verifyAction || !formElement) {
        console.error("Missing required attributes for WebAuthn");
        return {
          emit: [
            "error",
            { detail: "Missing required attributes for WebAuthn" },
          ],
        };
      }

      return {
        optionsPromise: doAuth({
          optionsUrl,
          verifyAction,
          formData: formToJson(formElement),
        }),
      };
    }
  )
  .onPromiseResolved("optionsPromise", ({ verifyUrl }, result) => {
    return {
      emit: ["trigger", { detail: [verifyUrl, result.optionsPromise] }],
    };
  })
  .onPromiseRejected("optionsPromise", (_, result) => {
    console.error("WebAuthn error:", result.optionsPromise);
    return {
      emit: [
        "error",
        {
          detail: {
            message:
              result.optionsPromise instanceof Error
                ? result.optionsPromise.message
                : "WebAuthn operation failed",
          },
        },
      ],
    };
  })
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

async function doAuth({
  optionsUrl,
  verifyAction,
  formData,
}: {
  optionsUrl: string;
  verifyAction: string;
  formData: Record<string, unknown>;
}) {
  // 1. Call the optionsUrl endpoint to get the options
  const response = await fetch(optionsUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(formData),
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch options: ${response.statusText}`);
  }

  const options = await response.json();

  let payload;
  if (verifyAction === "register") {
    payload = await startRegistration({ optionsJSON: options });
  } else if (verifyAction === "authenticate") {
    payload = await startAuthentication({ optionsJSON: options });
  } else {
    throw new Error(
      `Invalid verifyAction: ${verifyAction}. Must be 'register' or 'authenticate'`
    );
  }

  return payload;
}
