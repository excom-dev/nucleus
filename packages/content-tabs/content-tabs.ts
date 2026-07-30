import type { ContentTabsBody } from "./content-tabs-body";
import type { ContentTabsHeader } from "./content-tabs-header";
import { ConstructorType, Nucleus } from "@excom-dev/nucleus";

type TContentTabsHeader = typeof ContentTabsHeader.CustomElement;
type TContentTabsBody = typeof ContentTabsBody.CustomElement;

/**
 * Tabs / accordion primitive. Click a `<content-tabs-header>` to show its
 * paired `<content-tabs-body>` — pair by matching `tab-name`, or by
 * position when both are unnamed. Nested `<content-tabs>` groups are
 * isolated from their ancestors.
 *
 * @summary Tabs / accordion — single, multi, or toggle selection.
 *
 * @listens content-tabs-header-opened - Closes sibling headers when
 *   `tab-type` is `single` (default) or `toggle`.
 *
 * @child content-tabs-header - Clickable tab headers.
 * @child content-tabs-body - Panels shown / hidden to match their header.
 */
export const ContentTabs = Nucleus({
  tag: "content-tabs",
  props: {
    /**
     * @option
     * Selection mode. `single` opens one header at a time (radio-like);
     * `multi` allows any number open at once (accordion); `toggle` is
     * like `single`, but re-clicking the open header closes it.
     * @values single | multi | toggle
     * @default single
     */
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
