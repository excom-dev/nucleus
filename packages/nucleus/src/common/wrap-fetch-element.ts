import { headersToEntries } from "./index";
import type { NEvent, Nucleus } from "../nucleus";
type N = ReturnType<typeof Nucleus>

const triggerSubmit = (event: NEvent<any>) => ({
  emit: [event.currentTarget?.localName + "-submit"],
});

export const wrapFetchElement = <T>(
  _element: T
): T => {
  const element = _element as N
  element
    .onPropChanged("eventsSubmit", ({ eventsSubmit }, { oldValue }) => ({
      ...(oldValue?.length
        ? { removeListeners: oldValue.map((eventName) => [eventName, triggerSubmit]) }
        : {}),
      ...(eventsSubmit?.length
        ? { addListeners: eventsSubmit.map((eventName) => [eventName, triggerSubmit]) }
        : {}),
    }))
    .onEventDefault(`${element.config.tag}-loading`, ({ detail }) => ({
      loading: true,
      success: false,
      error: false,
      fetchArgs: detail,
    }))
    .onPropSet(
      ["loading", "action", "fetchArgs"],
      ({ loading, action, fetchArgs, responsePromise }) =>
        // TODO: still need to consider scenario where request is changed and need to abort previous request
        // Currently, if a new request is made before the previous one is resolved, the new one will be ignored
        loading &&
        action &&
        fetchArgs &&
        !responsePromise && {
          responsePromise: fetch(action, {
            ...fetchArgs,
            ...(fetchArgs.body && { body: JSON.stringify(fetchArgs.body) }),
          }),
        }
    )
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
    .onEventDefault(`${element.config.tag}-response`, async ({ target, detail }) => {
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
    })
    .onEventDefault(`${element.config.tag}-success`, ({ detail, target }) => {
      if (
        target.navigateSuccess &&
        window.location.href !==
          new URL(target.navigateSuccess, window.location.origin).href
      ) {
        window.location.href = target.navigateSuccess;
      }
      return {
        loading: false,
        success: true,
        error: false,
        data: detail,
      };
    })
    .onEventDefault(`${element.config.tag}-error`, ({ detail, target }) => {
      if (
        target.navigateError &&
        window.location.href !==
          new URL(target.navigateError, window.location.origin).href
      ) {
        window.location.href = target.navigateError;
      }
      return {
        loading: false,
        success: false,
        error: true,
        data: detail,
      };
    }).onPropSet("data", () => ({
      emit: ["nucleus-provision", { bubbles: true, composed: true }],
    }));
  return element;
};
