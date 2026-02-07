import { NucleusError } from "./nucleus-error";
import type { NucleusInternal as NucleusInternalType } from "./nucleus-internal";
import { AnyFunction, EffectorOptions } from "./types";
import { isChildEffect } from "./utils";
import { importDevtools } from "@excom-dev/uikit-devtools";
import {
  Converter,
  ExecHandlerFn,
  toArray,
  unique,
} from "@excom-dev/uikit-utils";

// START DEV UTILS - ONLY IMPORTED IN DEV MODE
const devUtils = importDevtools();

interface TLifecycleConfig {
  key: string;
  isBatched: boolean;
  batchPrefix?: string;
  triggerFn?: (
    instance: NucleusInternalType,
    batchPrefix: string,
    name: string
  ) => void;
  batchNames?: (names: string[]) => string[];
  batchExecFn?: ExecHandlerFn;
  effectorOptions?: (nameArray: string[]) => EffectorOptions;
}

// The order of these lifecycle configs is important, because some of them may
// listen to the same batch names, but some should be processed before others.
// For example, .onConnected() should be processed before .onPropSet("isMounted"),
export const LifecycleConfigs: TLifecycleConfig[] = [
  {
    key: "constructed",
    isBatched: true,
    batchNames: () => ["message:constructed"],
  },
  {
    key: "connected",
    isBatched: true,
    batchNames: () => ["isMounted"],
    effectorOptions: () => ({
      validateInput: ([element]) => element.isMounted && [element],
    }),
  },
  {
    key: "adopted",
    isBatched: true,
    batchNames: () => ["isAdopted"],
    effectorOptions: () => ({
      validateInput: ([element]) => element.isAdopted && [element],
    }),
  },
  {
    key: "error",
    isBatched: true,
    batchNames: () => ["message:error"],
    effectorOptions: () => ({
      validateInput: ([element, notifs]) => [element, notifs["message:error"]],
    }),
  },
  {
    key: "effect",
    batchNames: (nameArray) => [...nameArray, "message:first-mount"],
    isBatched: true,
    effectorOptions: (nameArray) => ({
      validateInput: ([element, previous]) =>
        (element.isMounted || element.wasMounted) &&
        !!nameArray.find((name) => name in previous) && [element, previous],
    }),
  },
  {
    key: "propUnset",
    isBatched: true,
    batchNames: (nameArray) => [...nameArray, "message:first-mount"],
    effectorOptions: (nameArray) => ({
      validateInput: ([element, previous]) =>
        (element.isMounted || element.wasMounted) &&
        !!Object.keys(previous).find(
          (name) =>
            nameArray.includes(name) &&
            !(
              Converter.type(
                element._n_.ctr.getPropConfig({ prop: name })!.type
              )?.prop.isTruthy(element[name]) ?? element[name]
            )
        ) && [element, previous],
      validateOutput: ([element], mutation) =>
        nameArray.every((name) => {
          if (
            name in mutation &&
            !mutation[name] &&
            !isChildEffect(
              mutation[name],
              element._n_.ctr.getPropConfig({ prop: name })!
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
    key: "propSet",
    isBatched: true,
    batchNames: (nameArray) => [...nameArray, "message:first-mount"],
    effectorOptions: (nameArray) => ({
      validateInput: ([element, previous]) =>
        (element.isMounted || element.wasMounted) &&
        !!Object.keys(previous).find(
          (name) =>
            nameArray.includes(name) &&
            (Converter.type(
              element._n_.ctr.getPropConfig({ prop: name })!.type
            )?.prop.isTruthy(element[name]) ??
              !!element[name])
        ) && [element, previous],
      validateOutput: ([element], mutation) =>
        nameArray.every((name) => {
          // child element effects allowed in own handlers. e.g. .onPropSet("myElement", () => ({myElement: {addListener: [...]}}))
          if (
            mutation[name] &&
            !isChildEffect(
              mutation[name],
              element._n_.ctr.getPropConfig({ prop: name })!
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
    key: "propChanged",
    isBatched: true,
    batchNames: (nameArray) => [...nameArray, "message:first-mount"],
    effectorOptions: (nameArray) => ({
      validateInput: ([element, previous]) =>
        (element.isMounted || element.wasMounted) &&
        !!nameArray.find((name) => name in previous) && [element, previous],
      validateOutput: ([element], mutation) =>
        nameArray.every((name) => {
          if (
            name in mutation &&
            !isChildEffect(
              mutation[name],
              element._n_.ctr.getPropConfig({ prop: name })!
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
    key: "promiseResolved",
    isBatched: true,
    batchPrefix: "promise:resolved:",
    triggerFn: linkPromiseToBatch("onResolved"),
    effectorOptions: () => ({
      validateInput: validatePromiseArgs("promise:resolved:"),
    }),
  },
  {
    key: "promiseRejected",
    isBatched: true,
    batchPrefix: "promise:rejected:",
    triggerFn: linkPromiseToBatch("onRejected"),
    effectorOptions: () => ({
      validateInput: validatePromiseArgs("promise:rejected:"),
    }),
  },
  {
    key: "promiseCancelled",
    isBatched: true,
    batchPrefix: "promise:cancelled:",
    triggerFn: linkPromiseToBatch("onCancelled"),
    effectorOptions: () => ({
      validateInput: validatePromiseArgs("promise:cancelled:"),
    }),
  },
  {
    key: "broadcast",
    isBatched: false,
  },
  {
    key: "event",
    isBatched: false,
  },
  {
    key: "eventDefault",
    isBatched: false,
    effectorOptions: () => ({
      delayNextTask: true,
      validateInput: ([element, e]: [any, Event]) =>
        element === e.target && !e.defaultPrevented && [element, e],
    }),
  },
  {
    key: "disconnected",
    isBatched: true,
    batchNames: () => ["isMounted"],
    effectorOptions: () => ({
      validateInput: ([element]) => !element.isMounted && [element],
    }),
  },
];

export const LifecycleConfigMap: Record<
  TLifecycleConfig["key"],
  TLifecycleConfig
> = LifecycleConfigs.reduce(
  (acc, config) => {
    acc[config.key] = config;
    return acc;
  },
  {} as Record<TLifecycleConfig["key"], TLifecycleConfig>
);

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
  ctr: typeof NucleusInternalType,
  lifecycleName: TLifecycleConfig["key"],
  nameArg: string | string[],
  fn: AnyFunction
) => {
  const nameArray = unique(toArray(nameArg));
  devUtils?.then((m) =>
    m?.setDebugLifecycleSignature(fn, lifecycleName, nameArray)
  );
  ctr.builtConfig.lifecycles[lifecycleName].push([nameArray, fn]);
  return ctr;
};

export const unregisterLifecycle = (
  ctr: typeof NucleusInternalType,
  lifecycleName: TLifecycleConfig["key"],
  nameArg: string | string[],
  fn: AnyFunction
) => {
  const nameArray = unique(toArray(nameArg));
  // if all names match entry[0], remove the entire entry
  // if some names match entry[0], remove the matching names from entry[0]
  ctr.builtConfig.lifecycles[lifecycleName] = ctr.builtConfig.lifecycles[
    lifecycleName
  ]
    .map(([_entryNames, entryFn]) => {
      if (entryFn === fn) {
        const entryNames = _entryNames.filter(
          (name) => !nameArray.includes(name)
        );
        if (entryNames.length === 0) {
          return false;
        } else {
          return [entryNames, entryFn];
        }
      }
      return [_entryNames, entryFn];
    })
    .filter(Boolean) as [string[], AnyFunction][];
  return ctr;
};
