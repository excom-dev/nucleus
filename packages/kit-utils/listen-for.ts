export type Lifecycle = "connected" | "disconnected" | "adopted";

const LIFECYCLES: readonly Lifecycle[] = [
  "connected",
  "disconnected",
  "adopted",
];
const PREFIX = "lifecycle:";

/**
 * Split a `listen-for` token list into event names and element
 * lifecycles. `lifecycle:connected` / `lifecycle:disconnected` /
 * `lifecycle:adopted` are lifecycles; every other token is an event name.
 * A `lifecycle:` token naming anything else lands in `unknown` (the caller
 * warns) and is neither an event nor a lifecycle. Duplicates are dropped,
 * order is kept.
 * @internal
 */
export function _parseListenFor(tokens: readonly string[] | null | undefined): {
  events: string[];
  lifecycles: Lifecycle[];
  unknown: string[];
} {
  const events: string[] = [];
  const lifecycles: Lifecycle[] = [];
  const unknown: string[] = [];
  for (const token of tokens ?? []) {
    if (!token) continue;
    if (token.startsWith(PREFIX)) {
      const name = token.slice(PREFIX.length) as Lifecycle;
      if (!LIFECYCLES.includes(name)) {
        if (!unknown.includes(token)) unknown.push(token);
      } else if (!lifecycles.includes(name)) {
        lifecycles.push(name);
      }
    } else if (!events.includes(token)) {
      events.push(token);
    }
  }
  return { events, lifecycles, unknown };
}
