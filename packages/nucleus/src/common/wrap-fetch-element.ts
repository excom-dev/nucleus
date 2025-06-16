import { superFetch } from "./index";
import type { Nucleus } from "../nucleus";
type N = ReturnType<typeof Nucleus>;

export const wrapFetchElement = <T>(_nElementClass: T): T => {
  const nElementClass = _nElementClass as N;
  const tagName = nElementClass.config.tag;
  nElementClass
    .onConstructed((element) => ({
      abortRequest: () => [
        {
          // these properties are the necessary ones for every
          // use case of aborting a request. Cannot put other
          // state props like `isSuccess` in here, since those
          // depend on the use case. E.g. aborting a req
          // when making a new one should not see `isLoading`
          // turned off, but disconnecting the element should.
          returns: element.fetchPromise?.abort?.() || false,
          fetchPromise: null,
        },
      ],
    }))
    .onEventDefault(
      `${tagName}-submit`,
      ({ target, detail }) =>
        detail.length === 2 && [
          target.fetchPromise
            ? { abortRequest: [], emit: [`${tagName}-aborted`] }
            : {},
          {
            fetchPromise: superFetch(detail[0], {
              ...detail[1],
              ...(detail[1].body
                ? { body: JSON.stringify(detail[1].body) }
                : {}),
            }),
            isLoading: true,
            isSuccess: false,
            isError: false,
          },
        ]
    )
    .onDisconnected(() => ({
      abortRequest: [],
      isLoading: false,
      isSuccess: false,
      isError: false,
    }))
    .onPropSet("fetchPromise", async ({ fetchPromise }) => {
      let responseData;
      try {
        const response = await (fetchPromise as Promise<Response>);
        responseData = {
          bodyUsed: response.bodyUsed,
          // @ts-ignore yes it does.
          headers: response.headers.entries().toArray(),
          ok: response.ok,
          redirected: response.redirected,
          status: response.status,
          statusText: response.statusText,
          type: response.type,
          url: response.url,
          body: response.headers
            .get("content-type")
            ?.includes("application/json")
            ? await response.json()
            : await response.text(),
        };
        if (responseData.status >= 400) {
          throw new Error("Reponse error code: " + responseData.status);
        }
        return [
          {
            isLoading: false,
            isSuccess: true,
            isError: false,
            data: responseData,
            fetchPromise: null,
          },
          { emit: [`${tagName}-success`, { detail: responseData }] },
        ];
      } catch (error) {
        if (error?.name !== "AbortError") {
          // if error response exists, set that as error data
          // if not, it's a programmatic error, and set as that
          const errorData = responseData || {
            message: error.message,
            stack: error.stack,
          };
          console.error(`Element error: ${tagName} - `, error);
          return [
            {
              isLoading: false,
              isSuccess: false,
              isError: true,
              data: errorData,
              fetchPromise: null,
            },
            { emit: [`${tagName}-error`, { detail: errorData }] },
          ];
        }
      }
    });
  return nElementClass as T;
};
