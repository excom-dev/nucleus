import { FetchableElement } from "@excom-dev/fetchable-element";
import { Nucleus } from "@excom-dev/nucleus";
import {
  startAuthentication,
  startRegistration,
} from "@simplewebauthn/browser";

export const WebAuthn = Nucleus.compose([
  FetchableElement,
  Nucleus({
    tag: "web-authn",
    props: {
      // options
      formRef: {
        type: String,
        // if reffing a form that is not a descendant, this element will not hear the `submit` event and thus must be triggered manually via `super-form-trigger` event
        defaultValue: () => ":scope form",
      },
      apiMethod: {
        type: String,
        defaultValue: () => "POST",
      },
      // url to fetch verification information from, for either register or authenticate
      optionsUrl: String,
      // "register" or "authenticate"
      startMethod: String,
      // url to send verification information to, for either register or authenticate
      verifyUrl: String,
      // private
      optionsPromise: Promise,
    },
  }),
])
  .defineMethods({
    doSubmit: ({
      verifyUrl,
      optionsUrl,
      startMethod,
      apiMethod,
      getFetchArgs,
      getFormElement,
    }) => {
      const formElement = getFormElement();
      if (!verifyUrl || !optionsUrl || !startMethod || !formElement) {
        console.error("Missing required attributes for WebAuthn");
        return {
          emit: [
            "error",
            { detail: "Missing required attributes for WebAuthn" },
          ],
        };
      }

      return {
        isLoading: true,
        optionsPromise: doAuth({
          fetchArgs: getFetchArgs([optionsUrl, { method: apiMethod }]),
          startMethod,
        }),
      };
    },
  })
  .onEvent("submit", (_, e) => {
    e.preventDefault();
    return { doSubmit: [] };
  })
  .onEvent("web-authn-trigger", (_, e) => {
    e.stopPropagation();
    return { doSubmit: [] };
  })
  .onEventDefault("web-authn-submit", (_, { detail }) => ({
    doFetch: [detail[0], detail[1]],
  }))
  .onPromiseResolved(
    "optionsPromise",
    ({ verifyUrl, apiMethod, getFetchArgs }, result) => ({
      emit: [
        "web-authn-submit",
        {
          detail: getFetchArgs([
            verifyUrl,
            { method: apiMethod, body: result.optionsPromise },
          ]),
        },
      ],
    })
  )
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
  });

async function doAuth({
  fetchArgs,
  startMethod,
}: {
  fetchArgs: [string, RequestInit];
  startMethod: string;
}) {
  // 1. Call the optionsUrl endpoint to get the options
  const response = await fetch(fetchArgs[0], {
    ...fetchArgs[1],
    body: JSON.stringify(fetchArgs[1].body),
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch options: ${response.statusText}`);
  }

  const options = await response.json();

  let payload;
  if (startMethod === "register") {
    payload = await startRegistration({ optionsJSON: options });
  } else if (startMethod === "authenticate") {
    payload = await startAuthentication({ optionsJSON: options });
  } else {
    throw new Error(
      `Invalid startMethod: ${startMethod}. Must be 'register' or 'authenticate'`
    );
  }

  return payload;
}
