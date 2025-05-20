import { headersToEntries, superFetch } from "./index";
import type { Nucleus } from "../nucleus";
type N = ReturnType<typeof Nucleus>;

export const wrapFetchElement = <T>(_nElementClass: T): T => {
  const nElementClass = _nElementClass as N;
  const tagName = nElementClass.config.tag;
  nElementClass
    .onConstructed((element) => ({
      cancelRequest: () => ({
        // these properties are the necessary ones for every
        // use case of cancelling a request. Cannot put other
        // state props like `isSuccess` in here, since those
        // depend on the use case. E.g. cancelling a req
        // when making a new one should not see `isLoading`
        // turned off, but disconnecting the element should.
        returns: element.fetchPromise?.cancel?.() || false,
        emit: [`${tagName}-cancelled`],
        fetchPromise: null,
      }),
    }))
    .onEventDefault(
      `${tagName}-submit`,
      ({ target, detail }) =>
        detail.length === 2 && [
          target.fetchPromise ? { cancelRequest: [] } : {},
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
      cancelRequest: [],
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
          headers: headersToEntries(response.headers),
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
        if (response.status >= 400) {
          throw new Error("Reponse error code: " + response.status);
        }
        return {
          emit: [`${tagName}-success`, { detail: response }],
          isLoading: false,
          isSuccess: true,
          isError: false,
          data: responseData,
          fetchPromise: null,
        };
      } catch (error) {
        if (error?.name !== "AbortError") {
          // if error response exists, set that as error data
          // if not, it's a programmatic error, and set as that
          const errorDetail = responseData || {
            detail: { message: error.message, stack: error.stack },
          };
          console.error(`Element error: ${tagName} - `, error);
          return {
            emit: [`${tagName}-error`, errorDetail],
            isLoading: false,
            isSuccess: false,
            isError: true,
            data: errorDetail,
            fetchPromise: null,
          };
        }
      }
    });
  return nElementClass;
};
