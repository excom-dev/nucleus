import { ConstructorType, Nucleus } from "@excom-dev/nucleus";

export const ContentTabsHeader = Nucleus({
  tag: "content-tabs-header",
  props: {
    // options
    tabName: String,
    // hybrid
    isOpen: Boolean,
    // private state
    _parentTabs:
      HTMLElement as unknown as ConstructorType<HTMLContentTabsElement>,
  },
})
  .defineMethods({
    _getParentTabs: (element) => {
      const tabs = element._parentTabs || element.closest("content-tabs");
      return [tabs && { _parentTabs: tabs }, { returns: tabs }];
    },
    _handleClick: (element) => ({
      isOpen: ["toggle", "multi"].includes(
        // @ts-expect-error - TODO: method typing
        element._getParentTabs()?.tabType as string
      )
        ? !element.isOpen
        : true,
    }),
    _syncCorrespondingBody: (element) => {
      // @ts-expect-error - TODO: method typing
      element._getParentTabs()?._queueSyncBody(element);
    },
  })
  .onPropUnset("isOpen", () => [{ _syncCorrespondingBody: [] }])
  .onPropSet("isOpen", () => [
    { _syncCorrespondingBody: [] },
    { emit: ["content-tabs-header-opened"] },
  ])
  .onEvent("click", () => ({ _handleClick: [] }))
  .onDisconnected(() => ({ _parentTabs: null }));
