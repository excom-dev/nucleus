import { ExecHandlerFn, toArray, unique } from "../common";
import CommonElement from "./common-element";
import { NucleusError } from "./nucleus-error";
import type NucleusInternal from "./nucleus-internal";
import { AnyFunction, EffectorOptions } from "./types";
import { effector, isChildPartialState, propIsTruthy } from "./utils";
import type TNucleusInternal from "./nucleus-internal";

interface TLifecycleConfig {
  key: string;
  batchPrefix?: string;
  batchLinkFn?: (
    instance: TNucleusInternal,
    batchPrefix: string,
    name: string
  ) => void;
  batchNames?: (names: string[]) => string[];
  batchExecFn?: ExecHandlerFn;
  effectorOptions?: (
    internalConstructor: typeof NucleusInternal,
    nameArg: string | string[],
    nameArray: string[]
  ) => EffectorOptions;
}

// The order of these lifecycle configs is important, because some of them may
// listen to the same batch names, but some should be processed before others.
// For example, .onConnected() should be processed before .onPropSet("isMounted"),
export const LifecycleConfigs: TLifecycleConfig[] = [
  {
    key: "constructedCallbacks",
  },
  {
    key: "connectedCallbacks",
  },
  {
    key: "adoptedCallbacks",
  },
  {
    key: "effectCallbacks",
  },
  {
    key: "propUnsetCallbacks",
    effectorOptions: (internalConstructor, _, nameArray) => ({
      validateArgs: ([element, previous]) =>
        !!Object.keys(previous).find(
          (name) =>
            nameArray.includes(name) &&
            !propIsTruthy(
              element[name],
              internalConstructor.getPropConfig({ prop: name })!.type
            )
        ) && [element, previous],
      validateInstruction: (_, mutation) =>
        nameArray.every((name) => {
          if (
            name in mutation &&
            !mutation[name] &&
            !isChildPartialState(
              mutation[name],
              internalConstructor.getPropConfig({ prop: name })!
            )
          ) {
            throw new NucleusError(
              `Cannot unset prop ${name} in its own onPropUnset handler.`
            );
          }
          return true;
        }),
    }),
  },
  {
    key: "propSetCallbacks",
    batchNames: (names) => [...names, "isMounted"],
    effectorOptions: (internalConstructor, _, nameArray) => ({
      validateArgs: ([element, previous]) =>
        element.isMounted &&
        !!Object.keys(previous).find(
          (name) =>
            nameArray.includes(name) &&
            propIsTruthy(
              element[name],
              internalConstructor.getPropConfig({ prop: name })!.type
            )
        ) && [element, previous],
      validateInstruction: (_, mutation) =>
        nameArray.every((name) => {
          // partial state of child elements allowed in own handlers. e.g. .onPropSet("myElement", () => ({myElement: {addListener: [...]}}))
          if (
            mutation[name] &&
            !isChildPartialState(
              mutation[name],
              internalConstructor.getPropConfig({ prop: name })!
            )
          ) {
            throw new NucleusError(
              `Cannot set prop ${name} in its own onPropSet handler.`
            );
          }
          return true;
        }),
    }),
  },
  {
    key: "propChangedCallbacks",
    batchNames: (names) => [...names, "isMounted"],
    effectorOptions: (internalConstructor, _, nameArray) => ({
      validateArgs: ([element, previous]) =>
        element.isMounted &&
        !!Object.keys(previous).find((name) => nameArray.includes(name)) && [
          element,
          previous,
        ],
      validateInstruction: (_, mutation) =>
        nameArray.every((name) => {
          if (
            name in mutation &&
            !isChildPartialState(
              mutation[name],
              internalConstructor.getPropConfig({ prop: name })!
            )
          ) {
            throw new NucleusError(
              `Cannot change prop ${name} in its own onPropChanged handler.`
            );
          }
          return true;
        }),
    }),
  },
  {
    key: "promiseResolvedCallbacks",
    batchPrefix: "promise:resolved:",
    batchLinkFn: linkPromiseToBatch("onResolved"),
    effectorOptions: () => ({
      validateArgs: validatePromiseArgs("promise:resolved:"),
    }),
  },
  {
    key: "promiseRejectedCallbacks",
    batchPrefix: "promise:rejected:",
    batchLinkFn: linkPromiseToBatch("onRejected"),
    effectorOptions: () => ({
      validateArgs: validatePromiseArgs("promise:rejected:"),
    }),
  },
  {
    key: "promiseCancelledCallbacks",
    batchPrefix: "promise:cancelled:",
    batchLinkFn: linkPromiseToBatch("onCancelled"),
    effectorOptions: () => ({
      validateArgs: validatePromiseArgs("promise:cancelled:"),
    }),
  },
  {
    key: "broadcastCallbacks",
    batchPrefix: "broadcast:",
    batchLinkFn: linkEventToBatch("addBroadcastListener"),
    batchExecFn: eventBatchExecFn,
    effectorOptions: (_, nameArg) => ({
      validateArgs: validateEventArgs(nameArg),
    }),
  },
  {
    key: "eventCallbacks",
    batchPrefix: "event:",
    batchLinkFn: linkEventToBatch("addListener"),
    batchNames: (names) => toArray(names),
    batchExecFn: eventBatchExecFn,
    effectorOptions: (_, nameArg) => ({
      validateArgs: validateEventArgs(nameArg),
    }),
  },
  {
    key: "eventDefaultCallbacks",
    batchPrefix: "event:",
    batchLinkFn: linkEventToBatch("addListener"),
    batchExecFn: eventBatchExecFn,
    effectorOptions: (_, nameArg) => ({
      // ensure all other listeners have chance to call preventDefault
      processAfterSyncHandlers: true,
      validateArgs: validateEventArgs(
        nameArg,
        (element, e: Event) => element === e.target && !e.defaultPrevented
      ),
      validateInstruction: ([_, events], mutation) =>
        []
          .concat(mutation?.emit || [])
          .concat(mutation?.emits?.flatMap(([type]) => type) || [])
          .every((type) => {
            if (toArray(events).some((e) => e.type === type)) {
              throw new NucleusError(
                `Cannot emit event "${type}" in its own onEventDefault handler.`
              );
            }
            return true;
          }),
    }),
  },
  {
    key: "disconnectedCallbacks",
  },
];

const LifecycleConfigMap: Record<TLifecycleConfig["key"], TLifecycleConfig> =
  LifecycleConfigs.reduce((acc, config) => {
    acc[config.key] = config;
    return acc;
  }, {} as Record<TLifecycleConfig["key"], TLifecycleConfig>);

function linkPromiseToBatch(method) {
  return (instance, batchPrefix, name) => {
    instance.queueManager.getQueue(name)[method]((state) => {
      instance.batchManager.notify(batchPrefix + name, state.value);
    });
  };
}
function linkEventToBatch(method) {
  return (instance, batchPrefix, name) =>
    CommonElement[method].apply(instance.element, [
      name,
      (e) => instance.batchManager.notify(batchPrefix + name, e),
    ]);
}

function validatePromiseArgs(batchPrefix: string) {
  return ([element, result]) => [
    element,
    Object.fromEntries(
      Object.entries(result as Record<string, unknown>)
        .filter(([key]) => key.startsWith(batchPrefix))
        .map(([key, value]) => [key.replace(/(.*):/, ""), value])
    ),
  ];
}

function validateEventArgs(
  nameArg: string | string[] = [],
  customFilter?: (element, event: Event) => boolean
) {
  const isArray = Array.isArray(nameArg);
  return ([element, result]) => {
    let events = result;
    if (customFilter) {
      events = result.filter((event: Event) => customFilter(element, event));
    }
    return events.length ? [element, isArray ? events : events[0]] : false;
  };
}

function eventBatchExecFn([batchNames, fn], notifs) {
  return fn.call(
    this,
    batchNames.map((n) => notifs[n])
  );
}

export const registerLifecycle = (
  internalConstructor: typeof NucleusInternal,
  lifecycleName: TLifecycleConfig["key"],
  nameArg: string | string[],
  fn: AnyFunction
) => {
  const conf = LifecycleConfigMap[lifecycleName];
  const nameArray = toArray(nameArg);
  const batchNames = unique(conf.batchNames?.(nameArray) || nameArray);
  const opts: EffectorOptions =
    conf?.effectorOptions?.(internalConstructor, nameArg, nameArray) || {};
  internalConstructor[lifecycleName].push([batchNames, effector(fn, opts)]);
  return internalConstructor;
};

export const unregisterLifecycle = (
  internalConstructor: typeof NucleusInternal,
  lifecycleName: TLifecycleConfig["key"],
  nameArg: string | string[],
  fn: AnyFunction
) => {
  const conf = LifecycleConfigMap[lifecycleName];
  const nameArray = toArray(nameArg);
  const batchNames = unique(conf.batchNames?.(nameArray) || nameArray);
  // if all names match entry[0], remove the entire entry
  // if some names match entry[0], remove the matching names from entry[0]
  internalConstructor[lifecycleName] = internalConstructor[
    lifecycleName
  ].filter(([entryNames, entryFn]) => {
    // @ts-ignore
    if (entryFn === fn || entryFn === fn._effectorSrc) {
      entryNames = entryNames.filter((name) => !batchNames.includes(name));
      if (entryNames.length === 0) {
        return false;
      }
    }
    return true;
  });
  return internalConstructor;
};
