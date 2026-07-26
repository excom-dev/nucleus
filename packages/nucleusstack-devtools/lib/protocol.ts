/** Must match `@excom-dev/nucleus` `NUCLEUSSTACK_DEVTOOLS_HOOK_KEY`. */
export const HOOK_KEY = "__NUCLEUSSTACK_DEVTOOLS_HOOK__";

/** Page-side API for DevTools eval / selection queries. */
export const PAGE_API_KEY = "__NUCLEUSSTACK_DEVTOOLS__";

export const MESSAGE_SOURCE = "nucleusstack-devtools";
export const PORT_NAME = "nucleusstack-devtools";
export const HOOK_VERSION = 1 as const;

export const MAX_LIFECYCLES_PER_ELEMENT = 200;

export type PublicizePath = readonly string[];

export type LifecycleRecord = {
  path: string[];
  elementId: string | null;
  tag: string | null;
  at: number;
  meta: Record<string, unknown>;
};

export type BridgeMessage =
  | {
      source: typeof MESSAGE_SOURCE;
      type: "publicize";
      record: LifecycleRecord;
    }
  | {
      source: typeof MESSAGE_SOURCE;
      type: "ready";
    };

export type PageDevtoolsApi = {
  getElementId: (el: Element | null | undefined) => string | null;
  getLifecycles: (el: Element | null | undefined) => LifecycleRecord[];
};
