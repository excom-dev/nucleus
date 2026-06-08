import type { ContentTabsBody } from "./content-tabs-body";
import type { ContentTabsHeader } from "./content-tabs-header";
import { ConstructorType, Nucleus } from "@excom-dev/nucleus";

type TContentTabsHeader = typeof ContentTabsHeader.CustomElement;
type TContentTabsBody = typeof ContentTabsBody.CustomElement;

export const ContentTabs = Nucleus({
  tag: "content-tabs",
  props: {
    // options:
    // single (default), multi, toggle
    tabType: String,

    // private state
    _headersToSync: Array as unknown as ConstructorType<TContentTabsHeader[]>,
    _mutationQueued: Boolean,
  },
})
  .defineMethods({
    getHeaders: (element) => ({
      returns: [
        ...element.querySelectorAll(
          "content-tabs-header:not(:scope content-tabs content-tabs-header)"
        ),
      ].filter(Boolean) as TContentTabsHeader[],
    }),
    getBodies: (element) => ({
      returns: [
        ...element.querySelectorAll(
          `content-tabs-body:not(:scope content-tabs content-tabs-body)`
        ),
      ].filter(Boolean) as TContentTabsBody[],
    }),
    // @ts-expect-error - TODO: method typing
    _syncBodies: ({ _headersToSync, getHeaders, getBodies }) => {
      const allHeaders = getHeaders();
      const allBodies = getBodies();
      [...new Set(_headersToSync)].forEach((header) => {
        const body = allBodies.find((body, bodyIndex) => {
          if (header.tabName) {
            return body.tabName === header.tabName;
          }
          return bodyIndex === allHeaders.indexOf(header);
        });
        if (body) {
          body.isOpen = header.isOpen;
        }
      });
      return { _headersToSync: [], _mutationQueued: false };
    },
    // @ts-expect-error - TODO: method typing
    _queueSyncBodies: ({ _mutationQueued, _syncBodies }) => {
      if (!_mutationQueued) {
        // `<content-tabs>` and associated elements require very heavy DOM querying, so we cache and batch what we can.
        queueMicrotask(_syncBodies);
        return { _mutationQueued: true };
      }
    },
    _queueSyncBody: ({ _headersToSync }, header) => [
      { _headersToSync: [...(_headersToSync || []), header] },
      { _queueSyncBodies: [] },
    ],
  })
  .onEvent("content-tabs-header-opened", (element, e) => {
    // close other headers
    e.stopPropagation();
    if ([null, "single", "toggle"].includes(element.tabType)) {
      element
        .getHeaders()
        // e.target is the header that was opened
        .filter((header) => header !== e.target)
        .forEach((header) => (header.isOpen = false));
    }
  })
  .onDisconnected(
    ({ isMoving }) =>
      !isMoving && { _headersToSync: null, _mutationQueued: false }
  );
