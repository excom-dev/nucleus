import type NucleusElement from "./nucleus-element";

// export type NucleusElement = NucleusInternalConstructor["Element"];

export interface PropChangedData {
  name: string;
  oldValue: any;
  newValue: any;
}

export type AnyFunction<Args extends any[] = any[], R = any> = (
  ...args: Args
) => R;

export type Obj<U = {}> = Record<string, any> & U;

export type PickGlobalElement<Tag> = Tag extends keyof HTMLElementTagNameMap
  ? HTMLElementTagNameMap[Tag]
  : HTMLElement;

export type PickRootTag<Conf extends Config> = Conf["renderRoot"] extends ConfigRoot
  ? PickGlobalElement<Conf["renderRoot"]["tag"]>
  : never;

export type GuaranteedFields<T> = {
  [P in keyof T]: NonNullable<T[P]>;
};

export type GuaranteedField<T, K extends keyof T> = T &
  GuaranteedFields<Pick<T, K>>;

export type GuaranteedFieldHelper<T, K> = K extends string
  ? K extends keyof T
    ? GuaranteedField<T, K>
    : never
  : never;

export type NullFields<T> = {
  [P in keyof T]: null;
};
export type NullField<T, K extends keyof T> = T & NullFields<Pick<T, K>>;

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

export type SetEventListenerEntry<Fn = EventListener> = [
  string,
  // TODO type as EventListener | Effector
  Fn,
  boolean,
  AddEventListenerOptions?
];

export type NCustomEventInit<CE = HTMLElement> = CustomEventInit & {
  target?: CE | HTMLElement;
};

export type EmitArgs<CE> = [string, NCustomEventInit<CE>?, EventListener?];

export type GlobalEventMap = GlobalEventHandlersEventMap &
  WindowEventHandlersEventMap &
  ElementEventMap;
export type PickGlobalEvent<EventName> = EventName extends keyof GlobalEventMap
  ? GlobalEventMap[EventName]
  : CustomEvent;

export type ListenerArgs<
  El,
  RS,
  EventName extends keyof GlobalEventMap | string
> = [
  EventName,
  // TODO type as EventListener | Effector
  Effector<[NEvent<El, unknown, PickGlobalEvent<EventName>>], RS>,
  AddEventListenerOptions?
];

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
interface TCommonElementOther<El> {
  removeAllListeners(): void;
  removeAllBroadcastListeners(): void;
  internal_disconnectEventListeners(): void;
  internal_reconnectEventListeners(): void;
  emit(...args: EmitArgs<El>): NEvent<unknown, El, CustomEvent>;
  emits(...args: EmitArgs<El>[]): NEvent<unknown, El, CustomEvent>[];
  broadcast(...args: EmitArgs<El>): NEvent<unknown, El, CustomEvent>;
  broadcasts(...args: EmitArgs<El>[]): NEvent<unknown, El, CustomEvent>[];
}

type _CommonElementListenerSignatures<El = unknown, RS = {}> = Partial<{
  [Key in keyof TCommonElementListeners<El, RS>]: AllowFalsyState<
    Parameters<TCommonElementListeners<El, RS>[Key]>
  >;
}>;
export interface CommonElementListenerSignatures<El = unknown, RS = {}>
  extends _CommonElementListenerSignatures<El, RS> {}

type _CommonElementOtherSignatures<El = unknown> = Partial<{
  [Key in keyof TCommonElementOther<El>]?: AllowFalsyState<
    Parameters<TCommonElementOther<El>[Key]>
  >;
}>;
interface CommonElementOtherSignatures<El = unknown>
  extends _CommonElementOtherSignatures<El> {}

type NativeElementFnSignatures<El> = {
  [Key in keyof El as El[Key] extends AnyFunction
    ? Key
    : never]: El[Key] extends AnyFunction
    ? AllowFalsyState<Parameters<El[Key]>>
    : never;
};
// export interface NativeElementFnSignatures<El = unknown> extends _NativeElementFnSignatures<El> {}

type NucleusProperty = {
  style?: Partial<CSSStyleDeclaration>;
};

// type UnionKeys<T> = T extends T? keyof T : never;
// type StrictUnionHelper<T, TAll> = T extends T? T & Partial<Record<Exclude<UnionKeys<TAll>, keyof T>, undefined>> : never;
// export type StrictUnion<T> = StrictUnionHelper<T, T>

// type ExactKeys<T1, T2> = Exclude<keyof T1, keyof T2> extends never
//     ? T1
//     : never
// export type Exact<T, Shape> = T extends Shape
//     ? ExactKeys<T, Shape>
//     : never;
// type Exact<A, B> = AreSame<A, B> extends true ? B : never;
// export type Exact2<T, U extends T> = {
//   [Key in keyof U]:
//       Key extends keyof T
//           ? U[Key] extends object
//               ? Exact2<T[Key], U[Key]>
//               : U[Key]
//           : never
// };
export type Without<T, U> = { [P in Exclude<keyof T, keyof U>]?: never };

export type SkipUnknown<T, U> = unknown extends T ? never : U;

export type XOR<
  A,
  B,
  C = unknown,
  D = unknown,
  E = unknown,
  F = unknown,
  G = unknown,
  H = unknown,
  I = unknown,
  J = unknown,
  K = unknown
> =
  | (Without<B & C & D & E & F & G & H & I & J & K, A> & A)
  | (Without<A & C & D & E & F & G & H & I & J & K, B> & B)
  | SkipUnknown<C, Without<A & B & D & E & F & G & H & I & J & K, C> & C>
  | SkipUnknown<D, Without<A & B & C & E & F & G & H & I & J & K, D> & D>
  | SkipUnknown<E, Without<A & B & C & D & F & G & H & I & J & K, E> & E>
  | SkipUnknown<F, Without<A & B & C & D & E & G & H & I & J & K, F> & F>
  | SkipUnknown<G, Without<A & B & C & D & E & F & H & I & J & K, G> & G>
  | SkipUnknown<H, Without<A & B & C & D & E & F & G & I & J & K, H> & H>
  | SkipUnknown<I, Without<A & B & C & D & E & F & G & H & J & K, I> & I>
  | SkipUnknown<J, Without<A & B & C & D & E & F & G & H & I & K, J> & J>
  | SkipUnknown<K, Without<A & B & C & D & E & F & G & H & I & J, K> & K>;

export interface MetaProps {
  returns?: unknown;
}

// BaseState
export type BaseState<El> = CommonElementOtherSignatures<El> &
  MetaProps & {
    // short circuit if the property is never
    [Key in keyof El as El[Key] extends never | HTMLElement
      ? never
      : Key]?: Key extends keyof NucleusProperty // if native key is handled specially by `processStateMutation()`
      ? NucleusProperty[Key]
      : // if the property is a function on the element itself
      Key extends keyof NativeElementFnSignatures<El>
      ? NativeElementFnSignatures<El>[Key]
      : // all other properties, pull from the element itself
        El[Key];
  };

export type ChildPartialState<
  CE,
  BottomOfState = never,
  C = GuaranteedFields<CE>
> = {
  [Key in keyof C as C[Key] extends HTMLElement ? Key : never]?:
    | (C[Key] extends HTMLElement
        ? BaseState<C[Key]> &
            (BottomOfState extends never
              ? {}
              : CommonElementListenerSignatures<C[Key]>)
        : never)
    | C[Key]
    | null;
};

export type BaseNative = BaseState<HTMLElement>;

// WRAPPERS
export type AllowFalsyState<S> =
  | S
  | undefined
  | false
  | null
  | void
  | string
  | number;

export type ReturnState<
  CustomElement extends NucleusElement,
  _BaseState = BaseState<CustomElement>,
  _ChildPartialState = ChildPartialState<CustomElement>,
  _BottomOfState = AllowFalsyState<_BaseState & _ChildPartialState>,
  _StateWithoutListeners = _BaseState &
    ChildPartialState<CustomElement, _BottomOfState>,
  RS = AllowFalsyState<
    _StateWithoutListeners &
      CommonElementListenerSignatures<CustomElement, _BottomOfState>
  >
> = RS;

export type DiffStates<AttemptedState, ExpectedState> =
  // TODO
  ExpectedState;

export type DetermineReturnType<AttemptedState, ExpectedState> =
  // AttemptedState is the state the developer is returning from their function
  // ExpectedState is the state the CustomElement expects to receive, based on its config, lifecycle, etc
  AttemptedState extends Promise<infer Value>
    ? Promise<DiffStates<Value, ExpectedState>>
    : AttemptedState extends Array<Obj>
    ? Array<DiffStates<AttemptedState[number], ExpectedState>>
    : AttemptedState extends Obj
    ? DiffStates<AttemptedState, ExpectedState>
    : never;

export type Effector<
  Args extends any[] = any[],
  ExpectedState = {},
  T extends AnyFunction = AnyFunction
  // magical
> = T extends (...args: any) => infer X
  ? (...args: Args) => DetermineReturnType<X, ExpectedState>
  : never;

// NucleusElement Core
export interface PropTypeMap {
  string: string | null;
  number: number | null;
  boolean: boolean;
  tokens: string[];
  array: any[] | null;
  object: Record<string, any> | null;
  element: HTMLElement | null;
  effector: Effector;
  /* TODO
   * https://developer.mozilla.org/en-US/docs/Web/API/CustomStateSet
   * Once `CustomStateSet` is fully accepted in the W3 spec and added to the javascript element.matches(queryselector) method,
   * add a `state` type (or config inside PropConfig like { as: "attr" | "state"})
   * that will toggle an elements state inside its `internals` (e.g. super-input:state(invalid))
   */
}

export type PropTypeKey = keyof PropTypeMap;

export interface PropConfig {
  type: PropTypeKey;
  notify?: boolean;
  attr?: false | string;
  prop?: string;
  // TODO: need to type this
  defaultValue?: any;
}
export interface BuiltPropConfig {
  type: PropTypeKey;
  notify: boolean;
  attr: false | string;
  prop: string;
  // TODO: need to type this
  defaultValue?: any;
}

export type DefaultProps = {
  didOnConnected: boolean;
};
export type DefaultPropName = "didOnConnected" | "renderRoot";
export type DefaultPropsConfig = Record<DefaultPropName, PropConfig>;
export type PropsConfig = Record<string, PropTypeKey | PropConfig>;
export type BuiltPropsConfig = Record<string, BuiltPropConfig>;

export type ConfigRoot = {
  tag: keyof HTMLElementTagNameMap;
  shadow?: ShadowRootMode;
  defaultSlots?: boolean;
  // TODO make this typecheck props e.g. keyof Config["props"]
};

export interface Config {
  tag: string;
  reflectDefaultProps?: DefaultPropName[];
  shadow?: ShadowRootMode;
  props: PropsConfig;
  renderRoot?: ConfigRoot;
  definitionOpts?: ElementDefinitionOptions;
}
export interface BuiltConfig {
  tag: string;
  reflectDefaultProps?: DefaultPropName[];
  shadow?: ShadowRootMode;
  props: BuiltPropsConfig;
  renderRoot?: ConfigRoot;
  definitionOpts?: ElementDefinitionOptions;
}

export interface PromiseObj {
  promise?: Promise<any>;
  resolve: (value: unknown) => void;
  reject: (reason?: any) => void;
}
export type PromiseMap = Record<string, PromiseObj>;
