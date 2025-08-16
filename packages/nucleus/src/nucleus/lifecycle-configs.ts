import { ExecHandlerFn, Converter, toArray, unique } from "../common";
import { NucleusError } from "./nucleus-error";
import type {
  default as NucleusInternal,
  default as TNucleusInternal,
} from "./nucleus-internal";
import { AnyFunction, EffectorOptions } from "./types";
import { isChildPartialState } from "./utils";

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
      validateArgs: ([element]) => element.isMounted && [element],
    }),
  },
  {
    key: "adopted",
    isBatched: true,
    batchNames: () => ["isAdopted"],
    effectorOptions: () => ({
      validateArgs: ([element]) => element.isAdopted && [element],
    }),
  },
  {
    key: "effect",
    isBatched: true,
  },
  {
    key: "propUnset",
    isBatched: true,
    batchNames: (nameArray) => [...nameArray, "message:first-mount"],
    effectorOptions: (nameArray) => ({
      validateArgs: ([element, previous]) =>
        !!Object.keys(previous).find(
          (name) =>
            nameArray.includes(name) &&
            !(
              Converter.type(
                element._n_.ctr.getPropConfig({ prop: name })!.type
              )?.prop.isTruthy(element[name]) ?? element[name]
            )
        ) && [element, previous],
      validateInstruction: ([element], mutation) =>
        nameArray.every((name) => {
          if (
            name in mutation &&
            !mutation[name] &&
            !isChildPartialState(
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
      validateArgs: ([element, previous]) =>
        element.isMounted &&
        !!Object.keys(previous).find(
          (name) =>
            nameArray.includes(name) &&
            (Converter.type(
              element._n_.ctr.getPropConfig({ prop: name })!.type
            )?.prop.isTruthy(element[name]) ??
              !!element[name])
        ) && [element, previous],
      validateInstruction: ([element], mutation) =>
        nameArray.every((name) => {
          // partial state of child elements allowed in own handlers. e.g. .onPropSet("myElement", () => ({myElement: {addListener: [...]}}))
          if (
            mutation[name] &&
            !isChildPartialState(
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
      validateArgs: ([element, previous]) =>
        element.isMounted &&
        !!Object.keys(previous).find((name) => nameArray.includes(name)) && [
          element,
          previous,
        ],
      validateInstruction: ([element], mutation) =>
        nameArray.every((name) => {
          if (
            name in mutation &&
            !isChildPartialState(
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
      validateArgs: validatePromiseArgs("promise:resolved:"),
    }),
  },
  {
    key: "promiseRejected",
    isBatched: true,
    batchPrefix: "promise:rejected:",
    triggerFn: linkPromiseToBatch("onRejected"),
    effectorOptions: () => ({
      validateArgs: validatePromiseArgs("promise:rejected:"),
    }),
  },
  {
    key: "promiseCancelled",
    isBatched: true,
    batchPrefix: "promise:cancelled:",
    triggerFn: linkPromiseToBatch("onCancelled"),
    effectorOptions: () => ({
      validateArgs: validatePromiseArgs("promise:cancelled:"),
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
      processAfterSyncHandlers: true,
      validateArgs: ([element, e]: [any, Event]) =>
        element === e.target && !e.defaultPrevented && [element, e],
    }),
  },
  {
    key: "disconnected",
    isBatched: true,
    batchNames: () => ["isMounted"],
    effectorOptions: () => ({
      validateArgs: ([element]) => !element.isMounted && [element],
    }),
  },
];

export const LifecycleConfigMap: Record<
  TLifecycleConfig["key"],
  TLifecycleConfig
> = LifecycleConfigs.reduce((acc, config) => {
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
  ctr: typeof NucleusInternal,
  lifecycleName: TLifecycleConfig["key"],
  nameArg: string | string[],
  fn: AnyFunction
) => {
  const nameArray = unique(toArray(nameArg));
  ctr.builtConfig.lifecycles[lifecycleName].push([nameArray, fn]);
  return ctr;
};

export const unregisterLifecycle = (
  ctr: typeof NucleusInternal,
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
