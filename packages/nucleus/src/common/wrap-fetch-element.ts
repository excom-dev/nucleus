import { headersToEntries, superFetch } from "./index";
import type { NEvent, Nucleus } from "../nucleus";
type N = ReturnType<typeof Nucleus>;

const triggerSubmit = (event: NEvent<any>) => ({
  emit: [event.currentTarget?.localName + "-submit"],
});

export const wrapFetchElement = <T>(_element: T): T => {
  const element = _element as N;
  element
    .onConstructed((element) => ({
      cancelRequest: () => ({
        returns: element.responsePromise?.cancel?.() || false,
      }),
    }))
    .onPropChanged("eventsSubmit", ({ eventsSubmit }, { oldValue }) => ({
      ...(oldValue?.length
        ? {
            removeListeners: oldValue.map((eventName) => [
              eventName,
              triggerSubmit,
            ]),
          }
        : {}),
      ...(eventsSubmit?.length
        ? {
            addListeners: eventsSubmit.map((eventName) => [
              eventName,
              triggerSubmit,
            ]),
          }
        : {}),
    }))
    .onEventDefault(`${element.config.tag}-loading`, ({ detail }) => ({
      isLoading: true,
      isSuccess: false,
      isError: false,
      fetchArgs: detail,
    }))
    .onPropSet(
      ["isLoading", "action", "fetchArgs"],
      ({ isLoading, action, fetchArgs, responsePromise }) =>
        // TODO: still need to consider scenario where request is changed and need to abort previous request
        // Currently, if a new request is made before the previous one is resolved, the new one will be ignored
        isLoading &&
        action &&
        fetchArgs && [
          responsePromise ? { cancelRequest: [] } : {},
          {
            responsePromise: superFetch(action, {
              ...fetchArgs,
              ...(fetchArgs.body && { body: JSON.stringify(fetchArgs.body) }),
            }),
          },
        ]
    )
    .onDisconnected(() => ({
      cancelRequest: [],
    }))
    .onPropSet("responsePromise", async ({ responsePromise }) => {
      try {
        const response = await (responsePromise as Promise<Response>);
        return {
          emit: [`${element.config.tag}-response`, { detail: response }],
          responsePromise: null,
          fetchArgs: null,
        };
      } catch (error) {
        return {
          emit: [
            `${element.config.tag}-error`,
            { detail: { message: error.message, stack: error.stack } },
          ],
          responsePromise: null,
          fetchArgs: null,
        };
      }
    })
    .onEventDefault(
      `${element.config.tag}-response`,
      async ({ target, detail }) => {
        try {
          const didRequestFail = detail.status >= 400;
          const eventInit = {
            detail: {
              bodyUsed: detail.bodyUsed,
              headers: headersToEntries(detail.headers),
              ok: detail.ok,
              redirected: detail.redirected,
              status: detail.status,
              statusText: detail.statusText,
              type: detail.type,
              url: detail.url,
              body: detail.headers
                .get("content-type")
                ?.includes("application/json")
                ? await detail.json()
                : await detail.text(),
            },
          };
          return {
            emits: [
              [
                didRequestFail
                  ? `${element.config.tag}-error`
                  : `${element.config.tag}-success`,
                eventInit,
              ],
              ...(!didRequestFail && target.emitsSuccess?.length
                ? target.emitsSuccess.map((eventName) => [eventName, eventInit])
                : []),
              ...(didRequestFail && target.emitsError?.length
                ? target.emitsError.map((eventName) => [eventName, eventInit])
                : []),
            ],
          };
        } catch (error) {
          return {
            emit: [
              `${element.config.tag}-error`,
              { detail: { message: error.message, stack: error.stack } },
            ],
          };
        }
      }
    )
    .onEventDefault(`${element.config.tag}-success`, ({ detail }) => {
      return {
        isLoading: false,
        isSuccess: true,
        isError: false,
        data: detail,
      };
    })
    .onEventDefault(`${element.config.tag}-error`, ({ detail }) => {
      return {
        isLoading: false,
        isSuccess: false,
        isError: true,
        data: detail,
      };
    });
  return element;
};
