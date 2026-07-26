import {
  HOOK_KEY,
  HOOK_VERSION,
  MAX_LIFECYCLES_PER_ELEMENT,
  MESSAGE_SOURCE,
  PAGE_API_KEY,
  type LifecycleRecord,
  type PageDevtoolsApi,
} from "../lib/protocol";

/**
 * MAIN-world probe. Installed at document_start so Nucleus finds the hook
 * before elements construct.
 *
 * Wire format: records are JSON-stringified before postMessage so the isolated
 * bridge / extension only ever sees plain data.
 */
export default defineContentScript({
  matches: ["<all_urls>"],
  runAt: "document_start",
  world: "MAIN",
  main() {
    const histories = new WeakMap<Element, LifecycleRecord[]>();
    const ids = new WeakMap<Element, string>();
    let nextId = 1;

    const getElementId = (el: Element | null | undefined): string | null => {
      if (!el) return null;
      const existing = ids.get(el);
      if (existing) return existing;
      const id = String(nextId++);
      ids.set(el, id);
      return id;
    };

    const derefWeak = (value: unknown): Element | undefined => {
      if (
        value &&
        typeof value === "object" &&
        typeof (value as WeakRef<Element>).deref === "function"
      ) {
        return (value as WeakRef<Element>).deref();
      }
      return undefined;
    };

    const postRecord = (record: LifecycleRecord) => {
      // Stringify in the page realm — eliminates cross-realm structured-clone
      // surprises before the isolated bridge touches the payload.
      window.postMessage(
        {
          source: MESSAGE_SOURCE,
          type: "publicize",
          recordJson: JSON.stringify(record),
        },
        "*",
      );
    };

    const api: PageDevtoolsApi = {
      getElementId,
      getLifecycles: (el) => (el ? (histories.get(el) ?? []) : []),
    };

    (globalThis as Record<string, unknown>)[PAGE_API_KEY] = api;

    (globalThis as Record<string, unknown>)[HOOK_KEY] = {
      version: HOOK_VERSION,
      inject: () => {
        // Renderer retained only if a future panel needs walk/inspect.
      },
      publicize: (
        path: readonly string[],
        meta: Record<string, unknown> = {},
      ) => {
        const el = derefWeak(meta.weakElement);
        const elementId = getElementId(el ?? null);
        const { weakElement: _weak, ...safeMeta } = meta;
        const record: LifecycleRecord = {
          path: [...path],
          elementId,
          tag:
            typeof safeMeta.tag === "string"
              ? safeMeta.tag
              : (el?.localName ?? null),
          at: Date.now(),
          meta: safeMeta,
        };

        if (el) {
          const list = histories.get(el) ?? [];
          // Store a JSON round-trip copy so history matches the wire format.
          const stored = JSON.parse(JSON.stringify(record)) as LifecycleRecord;
          histories.set(el, [...list, stored].slice(-MAX_LIFECYCLES_PER_ELEMENT));
        }

        postRecord(record);
      },
    };

    window.postMessage({ source: MESSAGE_SOURCE, type: "ready" }, "*");
  },
});
