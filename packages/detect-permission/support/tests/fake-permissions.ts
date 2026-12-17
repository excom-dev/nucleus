import { vi } from "@excom/nucleus-test";

export type FakeStatus = {
  name: string;
  state: PermissionState;
  listeners: Set<EventListener>;
  addEventListener: ReturnType<typeof vi.fn>;
  removeEventListener: ReturnType<typeof vi.fn>;
  /** Set `state` and dispatch `change` to every subscribed listener. */
  flip: (state: PermissionState) => void;
};

export const statuses: FakeStatus[] = [];

export const lastStatus = () => statuses[statuses.length - 1];

const createStatus = (name: string, state: PermissionState): FakeStatus => {
  const listeners = new Set<EventListener>();
  const status: FakeStatus = {
    name,
    state,
    listeners,
    addEventListener: vi.fn((_type: string, fn: EventListener) => {
      listeners.add(fn);
    }),
    removeEventListener: vi.fn((_type: string, fn: EventListener) => {
      listeners.delete(fn);
    }),
    flip(next) {
      status.state = next;
      [...listeners].forEach((fn) => fn(new Event("change")));
    },
  };
  statuses.push(status);
  return status;
};

/**
 * Fake `navigator.permissions`. `query` resolves a fresh status whose state
 * comes from `states[name]` (default `prompt`), or rejects for a name listed
 * in `unsupported` — as browsers do for names they lack.
 */
export const stubPermissions = (
  states: Record<string, PermissionState> = {},
  unsupported: string[] = []
) => {
  const query = vi.fn(async ({ name }: { name: string }) => {
    if (unsupported.includes(name)) throw new TypeError(`bad name ${name}`);
    return createStatus(name, states[name] ?? "prompt");
  });
  Object.defineProperty(navigator, "permissions", {
    value: { query },
    configurable: true,
  });
  return query;
};

/** Remove the fake (and the API altogether, as in an old browser). */
export const resetPermissions = () => {
  statuses.length = 0;
  delete (navigator as { permissions?: unknown }).permissions;
};

/** Install a navigator without the Permissions API. */
export const removePermissions = () => {
  Object.defineProperty(navigator, "permissions", {
    value: undefined,
    configurable: true,
  });
};
