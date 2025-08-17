import type NucleusInternal from "../nucleus-internal";
import { AnyFunction, Obj, PickGlobalElement } from "./shared.types";
import { Effector } from "./state.types";

export interface NativeNElement extends HTMLElement {
  // mocking _n_ for non-nucleus elements
  _n_: {
    element: NativeNElement;
    ctr?: typeof NucleusInternal;
    debug: NucleusInternal["debug"];
    eventListeners: NucleusInternal["eventListeners"];
    disconnectedEventListeners: NucleusInternal["disconnectedEventListeners"];
    broadcastListeners: NucleusInternal["broadcastListeners"];
    disconnectedBroadcastListeners: NucleusInternal["disconnectedBroadcastListeners"];
  };
}

export type NEvent<
  CT = unknown,
  T = unknown,
  E extends Event = CustomEvent
> = Omit<E, "currentTarget" | "target"> & {
  currentTarget: CT;
  target: T;
};

export type EventListenerArgs<Fn = EventListener> = [
  string,
  // TODO type as EventListener | Effector
  Fn,
  AddEventListenerOptions?
];

export type NCustomEventInit<CE = HTMLElement> = CustomEventInit & {
  target?: CE | HTMLElement;
};

export type EmitArgs<CE> = [string, NCustomEventInit<CE>?];

export type GlobalEventMap = GlobalEventHandlersEventMap &
  WindowEventHandlersEventMap &
  ElementEventMap;

export type PickGlobalEvent<EventName> = EventName extends keyof GlobalEventMap
  ? GlobalEventMap[EventName]
  : CustomEvent;

export interface TCommonElementListeners<El, RS> {
  addListener<EventName extends keyof GlobalEventMap | string>(
    // TODO use NEvent instead of EventListener args
    name: EventName,
    // TODO type as EventListener | Effector
    listener: Effector<[NEvent<El, unknown, PickGlobalEvent<EventName>>], RS>,
    opts?: AddEventListenerOptions
  ): void;
  addBroadcastListener<EventName extends keyof GlobalEventMap | string>(
    name: EventName,
    listener: Effector<[NEvent<El, unknown, PickGlobalEvent<EventName>>], RS>,
    opts?: AddEventListenerOptions
  ): void;
  removeListener(
    // Just passing Function here, since declaring anything more
    // specific seems to be unnecessary
    ...args: [string, Function]
  ): void;
  removeBroadcastListener(...args: [string, Function]): void;
  addListeners<EventName extends keyof GlobalEventMap | string>(
    ...args: [
      EventName,
      // TODO type as EventListener | Effector
      Effector<[NEvent<El, unknown, PickGlobalEvent<EventName>>], RS>,
      AddEventListenerOptions?
    ][]
  ): void;
  addBroadcastListeners<EventName extends keyof GlobalEventMap | string>(
    ...args: [
      EventName,
      Effector<[NEvent<El, unknown, PickGlobalEvent<EventName>>], RS>,
      AddEventListenerOptions?
    ][]
  ): void;
  removeListeners(...args: [string, Function][]): void;
  removeBroadcastListeners(...args: [string, Function][]): void;
  toggleListeners<EventName extends keyof GlobalEventMap | string>(
    ...args: [
      EventName,
      // TODO type as EventListener | Effector
      Effector<[NEvent<El, unknown, PickGlobalEvent<EventName>>], RS>,
      boolean,
      AddEventListenerOptions?
    ][]
  ): void;
  toggleBroadcastListeners<EventName extends keyof GlobalEventMap | string>(
    ...args: [
      EventName,
      Effector<[NEvent<El, unknown, PickGlobalEvent<EventName>>], RS>,
      boolean,
      AddEventListenerOptions?
    ][]
  ): void;
}

export interface TCommonElementOther<El> {
  removeAllListeners(): void;
  removeAllBroadcastListeners(): void;
  internal_disconnectEventListeners(): void;
  internal_reconnectEventListeners(): void;
  emit(...args: EmitArgs<El>): NEvent<unknown, El, CustomEvent>;
  emits(...args: EmitArgs<El>[]): NEvent<unknown, El, CustomEvent>[];
  broadcast(...args: EmitArgs<El>): NEvent<unknown, El, CustomEvent>;
  broadcasts(...args: EmitArgs<El>[]): NEvent<unknown, El, CustomEvent>[];
}

export type PickRenderRootTag<Conf extends OptsConfig> =
  Conf["renderRoot"] extends ConfigRenderRoot
    ? PickGlobalElement<Conf["renderRoot"]["tag"]>
    : never;

// NucleusElement Core
export interface PropTypeMap {
  string: string | null;
  number: number | null;
  boolean: boolean;
  tokens: string[];
  array: any[] | null;
  object: Obj | null;
  promise: Promise<any> | null;
  element: HTMLElement | null;
  effector: Effector<any, any>;
  /* TODO
   * https://developer.mozilla.org/en-US/docs/Web/API/CustomStateSet
   * Once `CustomStateSet` is fully accepted in the W3 spec and added to the javascript element.matches(queryselector) method,
   * add a `state` type (or config inside OptsPropConfig like { as: "attr" | "state"})
   * that will toggle an elements state inside its `internals` (e.g. super-input:state(invalid))
   */
}

export type PropTypeKey = keyof PropTypeMap;

type DefaultValueGetter<V> = (
  element: HTMLElement,
  propConfig: Omit<OptsPropConfig, "defaultValue">
) => V;
// type PropConfigDefaultValue = PropTypeMap[PropTypeKey]

type PropConfigDefaultValue = {
  [key in PropTypeKey]: key extends "effector"
    ? Effector<unknown[], any>
    : key extends "boolean"
    ? null | false
    : PropTypeMap[key] | DefaultValueGetter<PropTypeMap[key]>;
}[PropTypeKey];

export interface OptsPropConfig {
  type: PropTypeKey;
  notify?: "attr" | "prop" | false;
  attr?: false | string;
  prop?: string;
  defaultValue?: PropConfigDefaultValue;
  get?: (
    element: HTMLElement,
    props: Record<string, unknown>,
    propConfig: PropConfig
  ) => unknown;
  set?: (
    element: HTMLElement,
    props: Record<string, unknown>,
    propConfig: PropConfig,
    value: unknown
  ) => void;
}

export type PropConfig = Required<OptsPropConfig>;

export type DefaultProps = {
  isAdopted: boolean;
  wasMounted: boolean;
};
export type DefaultPropName =
  | "isMounted"
  | "isAdopted"
  | "wasMounted"
  | "isMoving"
  | "renderRoot";
export type DefaultPropsConfig = Record<DefaultPropName, OptsPropConfig>;
export interface DefaultConfig {
  props: DefaultPropsConfig;
}

// Options passed by custom element developer
export interface OptsConfig {
  tag: string;
  props: Record<string, PropTypeKey | OptsPropConfig>;
  reflectDefaultProps?: DefaultPropName[];
  shadow?: ShadowRootMode;
  renderRoot?: ConfigRenderRoot;
  events?: EventsConfig;
  broadcasts?: EventsConfig;
  definitionOpts?: ElementDefinitionOptions;
  effectors?: [string, AnyFunction][];
  lifecycles?: Lifecycles<[string[], AnyFunction]>;
}
export type BuiltConfig = {
  tag: string;
  props: Record<string, PropConfig>;
  reflectDefaultProps: DefaultPropName[];
  shadow?: ShadowRootMode;
  renderRoot?: ConfigRenderRoot;
  events: EventsConfig;
  broadcasts: EventsConfig;
  definitionOpts?: ElementDefinitionOptions;
  effectors: [string, AnyFunction][];
  lifecycles: Lifecycles<[string[], AnyFunction]>;
};
export interface RuntimeConfig {
  tag: string;
  props: Record<string, PropConfig>;
  reflectDefaultProps: DefaultPropName[];
  shadow?: ShadowRootMode;
  renderRoot?: ConfigRenderRoot;
  events: EventsConfig;
  broadcasts: EventsConfig;
  definitionOpts?: ElementDefinitionOptions;
  effectors: [string, Effector<any, any>][];
  lifecycles: Lifecycles<[string[], Effector<any, any>]>;
}

export interface Lifecycles<T> {
  constructed: T[];
  connected: T[];
  adopted: T[];
  disconnected: T[];
  promiseResolved: T[];
  promiseRejected: T[];
  promiseCancelled: T[];
  broadcast: T[];
  event: T[];
  eventDefault: T[];
  effect: T[];
  propUnset: T[];
  propSet: T[];
  propChanged: T[];
}

export type ConfigRenderRoot = {
  tag: keyof HTMLElementTagNameMap;
  shadow?: ShadowRootMode;
  defaultSlots?: boolean;
};

interface EventsConfig {
  [eventType: string]: {
    prefixWithTag?: boolean;
  };
}
