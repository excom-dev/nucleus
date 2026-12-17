/**
 * Demo helpers for docs-site live demos (`@use "/demo-utils"`). Each
 * function is a `handle:` listener for work Quark has no declaration for.
 */

/** `localStorage` key the `provider-storage` demo reads. */
export const DEMO_STORAGE_KEY = "demo-provider-storage";

/**
 * Stands in for app code writing storage (`provider-storage` demo): stores
 * the time, then sends `--get` to every provider of that key. Like a fetch,
 * a provider re-reads only when told, so the command forces the re-read. The
 * event is built here, not with Neutron's `invokeCommand`: a demo module
 * has no bare-specifier imports.
 */
export const seedDemoStorage = () => {
  localStorage.setItem(
    DEMO_STORAGE_KEY,
    JSON.stringify({ seededAt: new Date().toLocaleTimeString() })
  );
  document
    .querySelectorAll(`provider-storage[key-name="${DEMO_STORAGE_KEY}"]`)
    .forEach((provider) => {
      const init = { cancelable: true, composed: true };
      const Ctor = (globalThis as { CommandEvent?: typeof Event }).CommandEvent;
      const event = Ctor
        ? new (Ctor as new (t: string, i: object) => Event)("command", {
            ...init,
            command: "--get",
            source: null,
          })
        : Object.assign(new Event("command", init), {
            command: "--get",
            source: null,
          });
      provider.dispatchEvent(event);
    });
};

/** Feature flags the app already holds (`quark` js-api demo). */
export const DEMO_FLAGS = { "new-checkout": true, "gift-cards": false };

/**
 * Stands in for app JS handing its flags to the document (`quark` js-api
 * demo): writes `$app-flags` on the listening element.
 */
export const handFlagsOver = (event: Event) =>
  (event.currentTarget as Element).quark.setProperty("$app-flags", DEMO_FLAGS);

/**
 * Runs a renderable element's render / unrender thunk (`event.detail`)
 * inside a view transition (`renderable-element` render-event demo).
 */
export const renderInTransition = (event: CustomEvent<() => unknown>) => {
  if (!document.startViewTransition) return;
  event.preventDefault();
  document.startViewTransition(() => event.detail());
};
