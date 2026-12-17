import { KitLogger } from "@excom/kit-logger";
import { Neutron, TEvent } from "@excom/neutron";
import {
  _formSendable,
  ProvidableAction,
  ProvidableElement,
} from "@excom/providable-element";

const TAG = "provider-storage";

export type ProviderStorageChangedEvent = TEvent & {
  type: "provider-storage-changed";
  detail: {
    /** The `key-name` this element wrote. */
    keyName: string;
    /** The stored value before the write (`null` when absent / not valid JSON). */
    oldValue: unknown;
    /** The stored value after the write (`null` once deleted). */
    newValue: unknown;
  };
};

export type ProviderStorageErrorEvent = TEvent & {
  type: "provider-storage-error";
  detail: { message: string };
};

type StoreProps = { keyName?: string | null; storeName?: string | null };
type Json = Record<string, unknown>;

const areaName = (storeName?: string | null) =>
  storeName === "session" ? "session" : "local";

const getStore = (storeName?: string | null) =>
  areaName(storeName) === "session" ? sessionStorage : localStorage;

const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** JSON Merge Patch (RFC 7386): `null` removes a key, objects merge, the rest replaces. */
const mergePatch = (target: unknown, patch: unknown): unknown => {
  if (!isObject(patch)) return patch;
  const base = isObject(target) ? target : {};
  return Object.fromEntries(
    [...new Set([...Object.keys(base), ...Object.keys(patch)])]
      .filter((key) => patch[key] !== null)
      .map((key) => [
        key,
        Object.hasOwn(patch, key)
          ? mergePatch(base[key], patch[key])
          : base[key],
      ])
  );
};

/**
 * Method → next stored value (`undefined` removes the key). `read` parses
 * the stored value and throws when it is not JSON.
 */
const WRITES: Record<string, (read: () => unknown, payload: Json) => unknown> =
  {
    put: (_read, payload) => payload,
    patch: (read, payload) => mergePatch(read(), payload),
    post: (read, payload) => {
      const current = read();
      if (current === null) return [payload];
      if (!Array.isArray(current)) {
        throw new TypeError("post: the stored value is not an array");
      }
      return [...current, payload];
    },
    delete: () => undefined,
  };

/** Error state + `provider-storage-error`; nothing written / read. */
const errorState = (message: string) => ({
  isSuccess: false,
  isError: true,
  emit: [`${TAG}-error`, { detail: { message } }],
});

const failed = (error: unknown) => {
  KitLogger.error(TAG, error);
  return errorState(String(error));
};

/** Read `key-name` out of `store-name` as JSON → provision / state effect. */
const readStore = ({ keyName, storeName }: StoreProps) => {
  try {
    return {
      provision: JSON.parse(getStore(storeName).getItem(keyName!) || "null"),
      isSuccess: true,
      isError: false,
    };
  } catch (e) {
    return { provision: null, ...failed(e) };
  }
};

/** A write verb from the submit button / form `method` (`get` / `dialog` are no write). */
const formMethodOf = (
  form: HTMLFormElement | null,
  submitter: HTMLElement | null
) => {
  const method = (
    submitter?.getAttribute("formmethod") ||
    form?.getAttribute("method") ||
    ""
  ).toLowerCase();
  return Object.hasOwn(WRITES, method) ? method : null;
};

/**
 * `localStorage` / `sessionStorage` as a small JSON database: remember
 * drafts, preferences, carts and recently viewed items without app JS.
 * Name a `key-name` and the saved value is read into `provision` on
 * connect. To save a form, put the `<form>` inside and add
 * `listen-for="submit"` (autosave: `listen-for="change"`). The form's
 * `method` picks the write: `put` replaces, `patch` merges, `post` appends
 * to a list, `delete` removes.
 *
 * @summary JSON in `localStorage` / `sessionStorage`: read on connect, forms write.
 *
 * @example
 * <provider-storage key-name="draft" listen-for="lifecycle:connected provider-storage-changed">
 *   <provider-storage key-name="draft" listen-for="submit">
 *     <form><textarea name="note"></textarea><button>Save</button></form>
 *   </provider-storage>
 * </provider-storage>
 *
 * @command --get - Reads `key-name` into `provision`. A read happens when
 *   asked for, as with a fetch: send it after app code or another tab
 *   wrote the key.
 * @command --put - Stores its form as typed JSON (numbers, booleans, lists,
 *   nested names), replacing the stored value.
 * @command --patch - Merges its form into the stored object (JSON Merge
 *   Patch).
 * @command --post - Appends its form to the stored list (starts one when
 *   the key is absent).
 * @command --delete - Removes `key-name`.
 *
 * @fires provider-storage-changed - This element wrote `key-name`. It
 *   bubbles: an outer reader with
 *   `listen-for="provider-storage-changed"` re-reads on it. `provision`
 *   and `is-success` are already updated when it fires.
 * @type ProviderStorageChangedEvent
 * @fires provider-storage-error - After `is-error` is set: the stored value
 *   is not JSON, `post` met a stored non-list, the browser refused the
 *   write, or `form-ref` matched no form. `detail` is `{ message }`.
 * @type ProviderStorageErrorEvent
 */
export const ProviderStorage = Neutron.compose([
  ProvidableElement,
  Neutron({
    tag: "provider-storage",
    props: {
      // options
      /**
       * @option
       * Storage key. Setting or changing it re-reads (with
       * `lifecycle:connected`). Removing it clears `provision` and both
       * states.
       * @values <storage key>
       */
      keyName: String,
      /**
       * @option
       * Which Web Storage area. `local` survives the tab / browser closing;
       * `session` is per-tab and gone when the tab closes. Changing it re-reads
       * (with `lifecycle:connected`).
       * @values local, session
       * @default local
       */
      storeName: String,
      /**
       * @option
       * What an event does, the way `api-method` does for
       * `provider-fetch`: `get` reads, `put` replaces with its form, `patch`
       * merges the form in, `post` appends it to a list, `delete` removes
       * the key. The form's `method` (or its submit button's `formmethod`)
       * beats it, a command (`--put`) beats both. Unset: `put` with a form,
       * `get` without. Connecting always reads.
       * @values get, post, put, patch, delete
       */
      storeMethod: String,
      // state
      /**
       * @provision
       * The stored value (`JSON.parse`d) after a read or a write, or
       * `null` if the key is absent or the read failed. Not reflected as an
       * attribute.
       */
      provision: Object,
      /**
       * @state
       * The last read / write succeeded, including an absent key
       * (`provision` is `null`, not an error).
       */
      isSuccess: Boolean,
      /**
       * @state
       * The stored value is not JSON, `post` met a stored non-list, the
       * browser refused the write (quota, storage blocked), or `form-ref`
       * matched no form. Nothing was written.
       */
      isError: Boolean,
    },
  }),
])
  .defineMethods({
    _act: ({ keyName, storeName, storeMethod }, action: ProvidableAction) => {
      const { trigger, verb, form, submitter, payload } = action;
      if (!keyName) return;
      // connect / an address change only reads; else command > form > attribute
      const method =
        trigger === "lifecycle"
          ? "get"
          : (
              verb ??
              formMethodOf(form, submitter) ??
              storeMethod ??
              (payload ? "put" : "get")
            ).toLowerCase();
      if (method === "get") return readStore({ keyName, storeName });
      const write = Object.hasOwn(WRITES, method) ? WRITES[method] : null;
      if (!write || (method !== "delete" && !payload)) {
        KitLogger.warn(
          TAG,
          write
            ? `${method}: no form to store (a direct-child <form>, or form-ref)`
            : `unknown store-method "${method}"`
        );
        return;
      }
      // a write that stores the form checks it first; `delete` sends none
      if (method !== "delete" && !_formSendable(action)) return;
      const store = getStore(storeName);
      const read = () => JSON.parse(store.getItem(keyName) || "null");
      // a broken value: `put` / `delete` replace it, the others fail below
      const oldValue = (() => {
        try {
          return read();
        } catch {
          return null;
        }
      })();
      try {
        const next = write(read, payload!);
        if (next === undefined) store.removeItem(keyName);
        else store.setItem(keyName, JSON.stringify(next));
      } catch (error) {
        return failed(error);
      }
      const stored = readStore({ keyName, storeName });
      return {
        ...stored,
        emit: [
          `${TAG}-changed`,
          { detail: { keyName, oldValue, newValue: stored.provision } },
        ],
      };
    },
    // the base already logged it
    _formMissing: (_, message: string) => errorState(message),
  })
  .onEffect(["keyName", "storeName"], ({ keyName }, previous) => [
    { _addressChanged: [previous] },
    // `key-name` removed: nothing to show
    !keyName &&
      "keyName" in previous && {
        provision: null,
        isSuccess: false,
        isError: false,
      },
  ])
  .onCommand(
    ["get", ...Object.keys(WRITES)].map((verb) => `--${verb}`),
    (_, e) => ({ _runCommand: [e, e.command.slice(2)] })
  );

// <provider-storage key-name="results"></provider-storage>
// <provider-storage key-name="draft" store-name="session"></provider-storage>
