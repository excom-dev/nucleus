import {
  GlobalEventMap,
  PickGlobalEvent,
  XOR,
} from "./nucleus-types";
// Relevant links:
// https://stackoverflow.com/questions/77682092/why-does-typescripts-structural-typing-i-e-duck-typing-necessitate-non-str
// https://github.com/microsoft/TypeScript/issues/12936
// https://github.com/Microsoft/TypeScript/issues/3755
// https://github.com/Microsoft/TypeScript/issues/14094

// Outrageous that this doesn't work. TS is hot garbage for complex types.
type EE = {
  [K in keyof GlobalEventMap]: (e: GlobalEventMap[K]) => void;
};
type EventEntries = {
  [K in keyof EE]: [K, EE[K]];
}[keyof EE];
// e is somehow `any` here... if not a union, e.g. hardcoding ["error", (e: ErrorEvent) => void], it works.
// Also works with a union of less similar types
// const entry: EventEntries = ["error", (e) => undefined];
type X = XOR<
  ["error", ErrorEvent],
  ["abort", UIEvent]
>;

const lifecycleCb = (
  f
): {
  addListener: X;
} => ({
  addListener: [
    "error",
    "asdf",
  ],
});

// type LifecycleCb<T extends keyof GlobalEventMap> = () => ;
// [T, (e: GlobalEventMap[T]) => void];
// type X = ["error", (e: ErrorEvent) => void] |
//   ["abort", (e: UIEvent) => void]

// type Base = ["error", (e: any) => any];

// type BuildListener<U> = U extends Base ? [U[0], EE[U[0]]] : never
// type F = BuildListener<["error", () => void]>;

// const lifecycleCb = (f): {
//   addListeners: Base extends infer U ? BuildListener<U> : never;
// } => ({
//   addListeners: ["error", (e) => undefined],
// });

// function wrapper<T extends (...args: any[]) => any>(fn: T): T {
//   return fn;
// }
type LifecycleCb = (f: any) => any;
type BuildFnType<T> = (fn: T) => {
  addListeners: Base extends infer U ? BuildListener<U> : never;
};
function wrapper(fn: LifecycleCb extends infer U ? BuildFnType<U> : never) {
  return fn;
}
const testfn = wrapper(() => {
  return {
    addListeners: ["error", (e) => undefined],
  };
});

// Graveyard...
// ["error", (e: ErrorEvent) => void]
// type EventEntries = keyof GlobalEventMap extends infer EventName ? [EventName, (e: PickGlobalEvent<EventName>) => void] : never
// interface Listener {
//   addListener<EventName extends keyof GlobalEventMap>(
//     n: EventName,
//     l: (e: PickGlobalEvent<EventName>) => void
//   ): void;
// }
// type Test<EventName extends keyof GlobalEventMap | string> = (
//   name: EventName,
//   listener: PickGlobalEvent<EventName>
// ) => void;
// const x: { addListener: Parameters<Listener["addListener"]> } = {
//   addListener: ["error", (f) => undefined],
// addListener: (n, l) => undefined,
// };
// x.addListener("error", (e) => undefined)
// type TestListeners = typeof SuperImg.TopLevelListeners
// type TE = TestListeners
// const y: TE = {
//   addListener: ["error", new ErrorEvent("")]
// }
