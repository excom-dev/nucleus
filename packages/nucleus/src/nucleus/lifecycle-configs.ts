import { ExecHandlerFn, propIsTruthy, toArray, unique } from "../common";
import { NucleusError } from "./nucleus-error";
import type {
  default as NucleusInternal,
  default as TNucleusInternal,
} from "./nucleus-internal";
import { AnyFunction, EffectorOptions } from "./types";
import { effector, isChildPartialState } from "./utils";

interface TLifecycleConfig {
  key: string;
  isBatched: boolean;
  batchPrefix?: string;
  triggerFn?: (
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
    isBatched: true,
  },
  {
    key: "connectedCallbacks",
    isBatched: true,
  },
  {
    key: "adoptedCallbacks",
    isBatched: true,
  },
  {
    key: "effectCallbacks",
    isBatched: true,
  },
  {
    key: "propUnsetCallbacks",
    isBatched: true,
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
    isBatched: true,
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
    isBatched: true,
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
    isBatched: true,
    batchPrefix: "promise:resolved:",
    triggerFn: linkPromiseToBatch("onResolved"),
    effectorOptions: () => ({
      validateArgs: validatePromiseArgs("promise:resolved:"),
    }),
  },
  {
    key: "promiseRejectedCallbacks",
    isBatched: true,
    batchPrefix: "promise:rejected:",
    triggerFn: linkPromiseToBatch("onRejected"),
    effectorOptions: () => ({
      validateArgs: validatePromiseArgs("promise:rejected:"),
    }),
  },
  {
    key: "promiseCancelledCallbacks",
    isBatched: true,
    batchPrefix: "promise:cancelled:",
    triggerFn: linkPromiseToBatch("onCancelled"),
    effectorOptions: () => ({
      validateArgs: validatePromiseArgs("promise:cancelled:"),
    }),
  },
  {
    key: "broadcastCallbacks",
    isBatched: false,
  },
  {
    key: "eventCallbacks",
    isBatched: false,
  },
  {
    key: "eventDefaultCallbacks",
    isBatched: false,
    effectorOptions: (_, nameArg) => ({
      // ensure all other listeners have chance to call preventDefault
      processAfterSyncHandlers: true,
      validateArgs: ([element, e]: [any, Event]) =>
        element === e.target && !e.defaultPrevented && [element, e],
      // validateInstruction: ([_, event], mutation) =>
      //   []
      //     .concat(mutation?.emit || [])
      //     .concat(mutation?.emits?.flatMap(([type]) => type) || [])
      //     .every((type) => {
      //       if (event.type === type) {
      //         throw new NucleusError(
      //           `Cannot emit event "${type}" in its own onEventDefault handler.`
      //         );
      //       }
      //       return true;
      //     }),
    }),
  },
  {
    key: "disconnectedCallbacks",
    isBatched: true,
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
