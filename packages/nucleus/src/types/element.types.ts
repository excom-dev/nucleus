import type { NucleusInternal as NucleusInternalType } from "../nucleus-internal";
import { AnyFunction, Constructor, PickGlobalElement } from "./shared.types";
import { Effector } from "./effect.types";

export interface NativeNElement extends HTMLElement {
  // mocking _n_ for non-nucleus elements
  _n_: {
    element: NativeNElement;
    ctr?: typeof NucleusInternalType;
    debug?: NucleusInternalType["debug"];
    eventListeners: NucleusInternalType["eventListeners"];
    disconnectedEventListeners: NucleusInternalType["disconnectedEventListeners"];
    broadcastListeners: NucleusInternalType["broadcastListeners"];
    disconnectedBroadcastListeners: NucleusInternalType["disconnectedBroadcastListeners"];
  };
}

export type NEvent<
  CT = unknown,
  T = unknown,
  E extends Event = CustomEvent,
> = Omit<E, "currentTarget" | "target"> & {
  currentTarget: CT extends unknown ? EventTarget | null : CT;
  target: T extends unknown ? EventTarget | null : T;
};

export interface SuperAddEventListenerOptions extends AddEventListenerOptions {
  target?: EventTarget;
}

export type EventListenerArgs<Fn = EventListener> = [
  string,
  Fn,
  SuperAddEventListenerOptions?,
];

export type NCustomEventInit = CustomEventInit & {
  target?: HTMLElement;
};

export type EmitArgs = [string, NCustomEventInit?];

export type GlobalEventMap = GlobalEventHandlersEventMap &
  WindowEventHandlersEventMap &
  ElementEventMap;

export type PickGlobalEvent<EventName> = EventName extends keyof GlobalEventMap
  ? GlobalEventMap[EventName]
  : CustomEvent;

export interface TCommonElementListeners {
  addListener<EventName extends keyof GlobalEventMap | string>(
    // TODO use NEvent instead of EventListener args
    name: EventName,
    // TODO type as EventListener | Effector
    listener: (event: PickGlobalEvent<EventName>) => any,
    opts?: SuperAddEventListenerOptions,
  ): void;
  addBroadcastListener<EventName extends keyof GlobalEventMap | string>(
    name: EventName,
    listener: (event: PickGlobalEvent<EventName>) => any,
    opts?: AddEventListenerOptions,
  ): void;
  removeListener(
    // Just passing Function here, since declaring anything more
    // specific seems to be unnecessary
    ...args: [string, Function, SuperAddEventListenerOptions?]
  ): void;
  removeBroadcastListener(
    ...args: [string, Function, AddEventListenerOptions?]
  ): void;
  addListeners<EventName extends keyof GlobalEventMap | string>(
    ...args: [
      EventName,
      // TODO type as EventListener | Effector
      (event: PickGlobalEvent<EventName>) => any,
      SuperAddEventListenerOptions?,
    ][]
  ): void;
  addBroadcastListeners<EventName extends keyof GlobalEventMap | string>(
    ...args: [
      EventName,
      (event: PickGlobalEvent<EventName>) => any,
      AddEventListenerOptions?,
    ][]
  ): void;
  removeListeners(
    ...args: [string, Function, SuperAddEventListenerOptions?][]
  ): void;
  removeBroadcastListeners(
    ...args: [string, Function, AddEventListenerOptions?][]
  ): void;
  toggleListeners<EventName extends keyof GlobalEventMap | string>(
    ...args: [
      EventName,
      // TODO type as EventListener | Effector
      (event: PickGlobalEvent<EventName>) => any,
      boolean,
      SuperAddEventListenerOptions?,
    ][]
  ): void;
  toggleBroadcastListeners<EventName extends keyof GlobalEventMap | string>(
    ...args: [
      EventName,
      (event: PickGlobalEvent<EventName>) => any,
      boolean,
      AddEventListenerOptions?,
    ][]
  ): void;
}

export interface TCommonElementOther {
  removeAllListeners(): void;
  removeAllBroadcastListeners(): void;
  internal_disconnectEventListeners(): void;
  internal_reconnectEventListeners(): void;
  emit(...args: EmitArgs): CustomEvent;
  emits(...args: EmitArgs[]): CustomEvent;
  broadcast(...args: EmitArgs): CustomEvent;
  broadcasts(...args: EmitArgs[]): CustomEvent;
}

export type PickRenderRootTag<Conf extends OptsConfig> =
  Conf["renderRoot"] extends ConfigRenderRoot
    ? PickGlobalElement<Conf["renderRoot"]["tag"]>
    : never;

export type MapPropType<
  T extends abstract new (...args: any) => any,
  DefaultValue extends (...args: any) => any = () => null,
> = T extends typeof String
  ? string | ReturnType<DefaultValue>
  : T extends typeof Number
    ? number | ReturnType<DefaultValue>
    : T extends typeof Boolean
      ? boolean
      : T extends typeof DOMTokenList
        ? string[] | ReturnType<DefaultValue>
        : InstanceType<T> | ReturnType<DefaultValue>;

export type PropTypeKey =
  | typeof String
  | typeof Number
  | typeof Boolean
  | typeof DOMTokenList;

export interface OptsPropConfig {
  type: PropTypeKey | Function;
  notify?: "attr" | "prop" | false;
  attr?: false | string;
  prop?: string;
  defaultValue?: () => any;
  get?: (
    element: HTMLElement,
    props: Record<string, unknown>,
    propConfig: PropConfig,
  ) => unknown;
  set?: (
    element: HTMLElement,
    props: Record<string, unknown>,
    propConfig: PropConfig,
    value: unknown,
  ) => void;
  /* TODO
   * https://developer.mozilla.org/en-US/docs/Web/API/CustomStateSet
   * Implement `CustomStateSet` - when added to the javascript element.matches(queryselector) method,
   * add a `state` type like { as: "attr" | "state"} that will toggle an elements state inside
   * its `internals` (e.g. super-input:state(invalid))
   */
}

export type PropConfig = Required<OptsPropConfig>;

export type DefaultProps = {
  isMounted: boolean;
  isMoving: boolean;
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
  props: Record<string, PropTypeKey | OptsPropConfig | Function>;
  reflectDefaultProps?: DefaultPropName[];
  shadow?: ShadowRootMode;
  renderRoot?: ConfigRenderRoot;
  events?: EventsConfig;
  broadcasts?: EventsConfig;
  definitionOpts?: ElementDefinitionOptions;
  methods?: [string, AnyFunction][];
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
  methods: [string, AnyFunction][];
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
  methods: [string, Effector<any, any>][];
  lifecycles: Lifecycles<[string[], Effector<any, any>]>;
}

export interface Lifecycles<T> {
  constructed: T[];
  connected: T[];
  adopted: T[];
  disconnected: T[];
  error: T[];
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

export interface EventsConfig {
  [eventType: string]: {
    prefixWithTag?: boolean;
  };
}

export type PropsFromConfig<CustomTypes, Conf extends OptsConfig> = Omit<
  {
    [Name in keyof Conf["props"]]: Conf["props"][Name] extends OptsPropConfig
      ? Conf["props"][Name]["type"] extends Constructor
        ? Conf["props"][Name]["defaultValue"] extends Function
          ? MapPropType<
              Conf["props"][Name]["type"],
              Conf["props"][Name]["defaultValue"]
            >
          : MapPropType<Conf["props"][Name]["type"]>
        : never
      : Conf["props"][Name] extends Constructor
        ? MapPropType<Conf["props"][Name]>
        : never;
  },
  keyof CustomTypes
> &
  DefaultProps &
  CustomTypes;
