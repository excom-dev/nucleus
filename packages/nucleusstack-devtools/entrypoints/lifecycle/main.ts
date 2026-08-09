import {
  MESSAGE_SOURCE,
  PAGE_API_KEY,
  PORT_NAME,
  type BridgeMessage,
  type LifecycleRecord,
} from "../../lib/protocol";

const selectionEl = document.querySelector("#selection") as HTMLElement;
const listEl = document.querySelector("#lifecycle-calls") as HTMLOListElement;
const emptyEl = document.querySelector("#empty") as HTMLElement;

const MAX_STRING = 20;
const MAX_PREVIEW_ITEMS = 3;
const MAX_PREVIEW_DEPTH = 2;

let selectedElementId: string | null = null;
let records: LifecycleRecord[] = [];

const isEffectRecord = (record: LifecycleRecord) =>
  record.path[0] === "nucleus" && record.path[1] === "effect";

const formatTime = (at: number) =>
  new Date(at).toLocaleTimeString(undefined, {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    fractionalSecondDigits: 3,
  });

const truncateString = (value: string) =>
  value.length > MAX_STRING ? `${value.slice(0, MAX_STRING)}…` : value;

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);

type ValueDesc =
  | { kind: "null" | "undefined" | "empty-array" | "empty-object" | "function" }
  | { kind: "string" | "number" | "boolean" | "unknown" | "node"; text: string }
  | { kind: "constructor"; name: string }
  | { kind: "array"; items: unknown[] }
  | { kind: "object"; entries: [string, unknown][] };

const describeValue = (value: unknown): ValueDesc => {
  if (value === null) return { kind: "null" };
  if (value === undefined) return { kind: "undefined" };
  const t = typeof value;
  if (t === "string") {
    return {
      kind: "string",
      text: JSON.stringify(truncateString(value as string)),
    };
  }
  if (t === "number" || t === "boolean") {
    return { kind: t, text: String(value) };
  }
  if (t === "function") return { kind: "function" };
  if (Array.isArray(value)) {
    return value.length
      ? { kind: "array", items: value }
      : { kind: "empty-array" };
  }
  if (isPlainObject(value)) {
    if (typeof value.$constructor === "string" && !("$element" in value)) {
      return { kind: "constructor", name: value.$constructor };
    }
    if (typeof value.$element === "string") {
      return {
        kind: "node",
        text: `<${value.$element}${value.id ? `#${value.id}` : ""}>`,
      };
    }
    const keys = Object.keys(value);
    return keys.length
      ? { kind: "object", entries: keys.map((key) => [key, value[key]]) }
      : { kind: "empty-object" };
  }
  return { kind: "unknown", text: truncateString(String(value)) };
};

const leafText = (desc: ValueDesc): string | null => {
  switch (desc.kind) {
    case "null":
      return "null";
    case "undefined":
      return "undefined";
    case "function":
      return "Function";
    case "empty-array":
      return "[]";
    case "empty-object":
      return "{}";
    case "string":
    case "number":
    case "boolean":
    case "unknown":
    case "node":
      return desc.text;
    case "constructor":
      return desc.name;
    default:
      return null;
  }
};

const leafKind = (desc: ValueDesc): string => {
  switch (desc.kind) {
    case "empty-array":
      return "array";
    case "empty-object":
      return "object";
    case "function":
      return "constructor";
    default:
      return desc.kind;
  }
};

const span = (kind: string, text: string) => {
  const el = document.createElement("span");
  el.dataset.kind = kind;
  el.textContent = text;
  return el;
};

/** Compact one-line preview used in collapsed `<summary>` labels. */
const previewValue = (value: unknown, depth = 0): string => {
  const desc = describeValue(value);
  const leaf = leafText(desc);
  if (leaf != null) return leaf;

  if (desc.kind === "array") {
    if (depth >= MAX_PREVIEW_DEPTH) {
      return desc.items.length ? `[${desc.items.length}]` : "[]";
    }
    const shown = desc.items
      .slice(0, MAX_PREVIEW_ITEMS)
      .map((item) => previewValue(item, depth + 1));
    const more = desc.items.length > MAX_PREVIEW_ITEMS ? ", …" : "";
    return `[${shown.join(", ")}${more}]`;
  }

  if (desc.kind === "object") {
    if (depth >= MAX_PREVIEW_DEPTH) {
      return desc.entries.length ? `{…${desc.entries.length}}` : "{}";
    }
    const shown = desc.entries
      .slice(0, MAX_PREVIEW_ITEMS)
      .map(([key, val]) => `${key}: ${previewValue(val, depth + 1)}`);
    const more = desc.entries.length > MAX_PREVIEW_ITEMS ? ", …" : "";
    return `{ ${shown.join(", ")}${more} }`;
  }

  return "…";
};

/** Render a JSON value as nested collapsible details (objects/arrays collapsed). */
const renderValue = (
  value: unknown,
  { open = false, bare = false }: { open?: boolean; bare?: boolean } = {},
): Node => {
  const desc = describeValue(value);
  const leaf = leafText(desc);
  if (leaf != null) return span(leafKind(desc), leaf);

  if (desc.kind === "array") {
    const entries = renderEntries(
      desc.items.map((item, i) => [String(i), item]),
    );
    if (bare) {
      const root = document.createElement("div");
      root.dataset.kind = "array";
      root.dataset.role = "tree-root";
      root.append(entries);
      return root;
    }
    const details = document.createElement("details");
    details.open = open;
    details.dataset.kind = "array";
    const summary = document.createElement("summary");
    summary.textContent = previewValue(value);
    details.append(summary, entries);
    return details;
  }

  if (desc.kind === "object") {
    const entries = renderEntries(desc.entries);
    if (bare) {
      const root = document.createElement("div");
      root.dataset.kind = "object";
      root.dataset.role = "tree-root";
      root.append(entries);
      return root;
    }
    const details = document.createElement("details");
    details.open = open;
    details.dataset.kind = "object";
    const summary = document.createElement("summary");
    summary.textContent = previewValue(value);
    details.append(summary, entries);
    return details;
  }

  return span("unknown", "…");
};

const renderEntries = (entries: [string, unknown][]): HTMLElement => {
  const list = document.createElement("dl");
  list.dataset.role = "entries";
  for (const [key, val] of entries) {
    const row = document.createElement("div");
    row.dataset.role = "entry";
    const dt = document.createElement("dt");
    dt.textContent = key;
    const dd = document.createElement("dd");
    dd.append(renderValue(val));
    row.append(dt, dd);
    list.append(row);
  }
  return list;
};

const effectRecords = () => records.filter(isEffectRecord);

const render = () => {
  const effects = effectRecords();
  listEl.replaceChildren(
    ...effects.map((record) => {
      const signature =
        typeof record.meta.signature === "string" && record.meta.signature
          ? record.meta.signature
          : "(anonymous effector)";
      const lockDepth =
        typeof record.meta.lockDepth === "number" ? record.meta.lockDepth : 1;

      const item = document.createElement("li");
      item.style.setProperty("--lock-depth", String(Math.max(lockDepth - 1, 0)));

      const lifecycle = document.createElement("details");
      lifecycle.open = true;
      lifecycle.dataset.role = "lifecycle";

      const summary = document.createElement("summary");
      const sig = document.createElement("strong");
      sig.textContent = signature;
      sig.title = formatTime(record.at);
      summary.append(sig);

      const body = document.createElement("div");
      body.dataset.role = "body";

      const effectBlock = document.createElement("section");
      effectBlock.dataset.role = "effect";
      effectBlock.append(
        renderValue(record.meta.effect ?? {}, { bare: true }),
      );

      const appendMetaSection = (role: string, label: string, value: unknown) => {
        if (value == null) return;
        const block = document.createElement("section");
        block.dataset.role = role;
        const heading = document.createElement("h2");
        heading.textContent = label;
        block.append(heading, renderValue(value, { bare: true }));
        body.append(block);
      };

      // appendMetaSection("new-props", "State", record.meta.newProps);
      // appendMetaSection("old-props", "Previous State", record.meta.oldProps);
      body.append(effectBlock);

      lifecycle.append(summary, body);
      item.append(lifecycle);
      return item;
    }),
  );

  emptyEl.hidden = effects.length > 0;
};

const setSelectionLabel = (label: string, empty: boolean) => {
  selectionEl.textContent = label;
  selectionEl.toggleAttribute("data-empty", empty);
};

const evalInPage = <T>(expression: string): Promise<T | null> =>
  new Promise((resolve) => {
    browser.devtools.inspectedWindow.eval(
      expression,
      (result: T, exception) => {
        if (exception) {
          resolve(null);
          return;
        }
        resolve(result ?? null);
      },
    );
  });

const refreshFromSelection = async () => {
  const info = await evalInPage<{
    id: string | null;
    tag: string | null;
    lifecycles: LifecycleRecord[];
  } | null>(`(function () {
    const api = globalThis[${JSON.stringify(PAGE_API_KEY)}];
    const el = $0;
    if (!api || !el) return { id: null, tag: null, lifecycles: [] };
    return {
      id: api.getElementId(el),
      tag: el.localName || null,
      lifecycles: api.getLifecycles(el),
    };
  })()`);

  if (!info) {
    selectedElementId = null;
    records = [];
    setSelectionLabel("Page API unavailable — reload the tab", true);
    render();
    return;
  }

  selectedElementId = info.id;
  records = info.lifecycles ?? [];

  if (!info.tag) {
    setSelectionLabel("Select an element", true);
  } else if (!info.id) {
    setSelectionLabel(`<${info.tag}> — no publications yet`, false);
  } else {
    setSelectionLabel(`<${info.tag}>`, false);
  }

  render();
};

let refreshTimer: ReturnType<typeof setTimeout> | null = null;
const seenRecordKeys = new Set<string>();

/** Re-read $0 history from the page — authoritative live-update path. */
const scheduleRefreshFromSelection = () => {
  if (!selectedElementId) return;
  if (refreshTimer !== null) clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => {
    refreshTimer = null;
    void refreshFromSelection();
  }, 32);
};

const onBridgeMessage = (message: unknown) => {
  if (!message || typeof message !== "object") return;
  const msg = message as Record<string, unknown>;
  if (msg.source !== MESSAGE_SOURCE) return;
  if (msg.type !== "publicize") return;
  if (!selectedElementId) return;

  // Prefer appending when the payload is well-formed and matches $0.
  const record = msg.record as LifecycleRecord | undefined;
  if (record?.elementId && record.elementId === selectedElementId) {
    const key = `${record.elementId}|${record.at}|${record.path.join("/")}|${String(record.meta?.signature ?? "")}`;
    if (!seenRecordKeys.has(key)) {
      seenRecordKeys.add(key);
      if (seenRecordKeys.size > 500) {
        const first = seenRecordKeys.values().next().value;
        if (first !== undefined) seenRecordKeys.delete(first);
      }
      records = [...records, record];
      render();
      return;
    }
  }

  // Missing/mismatched elementId (or duplicate channel delivery): sync from page.
  scheduleRefreshFromSelection();
};

/**
 * Live updates need a channel that survives MV3 service-worker sleep:
 * - runtime.onMessage (direct from content script when Chrome delivers it)
 * - reconnecting port through background (fallback + keepalive)
 */
browser.runtime.onMessage.addListener((message) => {
  onBridgeMessage(message);
});

const connectPort = () => {
  const port = browser.runtime.connect({ name: PORT_NAME });
  port.onMessage.addListener((message) => {
    onBridgeMessage(message);
  });

  // Ping keeps the MV3 background service worker alive while the pane is open.
  const ping = setInterval(() => {
    try {
      port.postMessage({ source: MESSAGE_SOURCE, type: "ready" });
    } catch {
      clearInterval(ping);
    }
  }, 20000);

  port.onDisconnect.addListener(() => {
    clearInterval(ping);
    setTimeout(connectPort, 100);
  });
};
connectPort();

browser.devtools.panels.elements.onSelectionChanged.addListener(() => {
  seenRecordKeys.clear();
  void refreshFromSelection();
});

void refreshFromSelection();
