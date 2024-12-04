import type NucleusElement from "./nucleus-element";

// export type NucleusElement = NucleusInternalConstructor["Element"];

export interface PropChangedData {
  name: string;
  oldValue: any;
  newValue: any;
}

type Fn = (...args: any) => any;

export type PickGlobalElement<Tag> = Tag extends keyof HTMLElementTagNameMap
  ? HTMLElementTagNameMap[Tag]
  : HTMLElement;

export type PickMirrorTag<Conf extends Config> =
  Conf["mirror"] extends ConfigMirror
    ? PickGlobalElement<Conf["mirror"]["tag"]>
    : never;

export type GuaranteedFields<T> = {
  [P in keyof T]: NonNullable<T[P]>;
};

export type GuaranteedField<T, K extends keyof T> = T &
  GuaranteedFields<Pick<T, K>>;

export type NullFields<T> = {
  [P in keyof T]: null;
};
export type NullField<T, K extends keyof T> = T & GuaranteedFields<Pick<T, K>>;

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
  // TODO type as EventListener | FunctionalMutator
  Fn,
  AddEventListenerOptions?
];

export type SetEventListenerEntry<Fn = EventListener> = [
  string,
  // TODO type as EventListener | FunctionalMutator
  Fn,
  boolean,
  AddEventListenerOptions?
];

export type NCustomEventInit<CE> = CustomEventInit & {
  target?: CE;
};

export type EmitArgs<CE> = [string, NCustomEventInit<CE>?, EventListener?];

interface TCommonElementListeners<El, RS> {
  addListener(
    // TODO use NEvent instead of EventListener args
    ...args: EventListenerArgs<
      FunctionalMutator<RS, [NEvent<El, unknown, CustomEvent>]>
    >
  ): void;
  removeListener(
    ...args: EventListenerArgs<// Just passing Function here, since declaring anything more
    // specific seems to be unnecessary
    Function>
  ): void;
  addListeners(
    ...args: EventListenerArgs<
      FunctionalMutator<RS, [NEvent<El, unknown, CustomEvent>]>
    >[]
  ): void;
  removeListeners(...args: EventListenerArgs<Function>[]): void;
  toggleListeners(
    ...args: SetEventListenerEntry<
      FunctionalMutator<RS, [NEvent<El, unknown, CustomEvent>]>
    >[]
  ): void;
}
interface TCommonElementOther<El> {
  removeAllListeners(): void;
  internal_disconnectEventListeners(): void;
  internal_reconnectEventListeners(): void;
  emit(...args: EmitArgs<El>): NEvent<unknown, El, CustomEvent>;
  emits(...args: EmitArgs<El>[]): NEvent<unknown, El, CustomEvent>[];
}
export interface TCommonElement<El, RS>
  extends TCommonElementListeners<El, RS>,
    TCommonElementOther<El> {}
type CommonElementSignatures<El = unknown, RS = {}> = {
  [Key in keyof TCommonElement<El, RS>]: Parameters<
    TCommonElement<El, RS>[Key]
  >;
};
type CommonElementListenerSignatures<El = unknown, RS = {}> = {
  [Key in keyof TCommonElementListeners<El, RS>]: Parameters<
    TCommonElementListeners<El, RS>[Key]
  >;
};
type CommonElementOtherSignatures<El = unknown> = {
  [Key in keyof TCommonElementOther<El>]: Parameters<
    TCommonElementOther<El>[Key]
  >;
};

type NativeElementFnSignatures<El extends HTMLElement> = {
  [Key in keyof El as El[Key] extends Fn ? Key : never]: El[Key] extends Fn
    ? Parameters<El[Key]>
    : never;
};

export type NucleusProperty = {
  // root?: Partial<CE>;
  style?: Partial<CSSStyleDeclaration>;
};

// SUBSTATE
export type BaseState<CE extends HTMLElement> = {
  // short circuit if the property is never
  [Key in keyof CE]?: CE[Key] extends never
    ? never
    : // if native key is handled specially by `processStateMutation()`
    Key extends keyof NucleusProperty
    ? NucleusProperty[Key]
    : // if the property is a function on the element itself
    Key extends keyof NativeElementFnSignatures<CE>
    ? NativeElementFnSignatures<CE>[Key]
    : // all other properties, pull from the element itself
      CE[Key];
};

export type ChildSubState<El extends HTMLElement, ParentSubState = {}> = Partial<
  CommonElementSignatures<El, ParentSubState>
> &
  BaseState<El>;

export type SubState<
  CE extends NucleusElement,
  _SubState = BaseState<CE>
> = Partial<CommonElementSignatures<CE, _SubState>> & {
  // if the prop type is "element" or prop is `mirror`
  [Key in keyof _SubState]: _SubState[Key] extends HTMLElement
    ?
        | _SubState[Key]
        | StateWrappers<ChildSubState<_SubState[Key], _SubState>>
        | null
    : _SubState[Key];
};

// WRAPPERS
export type NonStateTypes<S> =
  | S
  | undefined
  | false
  | null
  | void
  | string
  | number;
export type StateWrappers<RS = {}, Wrapped = NonStateTypes<RS>> =
  | Wrapped
  | Array<Wrapped>
  | Array<Promise<Wrapped>>
  | Promise<Wrapped>
  | Promise<Array<Wrapped>>;

export type ReturnState<CE extends NucleusElement> = StateWrappers<
  SubState<CE>
>;

export type LifecycleCb<CE = unknown, RS = {}> = (element: CE) => RS;

export type PropSetCb<CE = unknown, RS = {}> = (
  element: CE,
  changeData: PropChangedData
) => RS;
export type PropSetCbsObj<CE = unknown, RS = {}> = Record<
  string,
  PropSetCb<CE, RS>[]
>;

export type PropUnsetCb<CE = unknown, RS = {}> = (
  element: CE,
  changeData: PropChangedData
) => RS;
export type PropUnsetCbsObj<CE = unknown, RS = {}> = Record<
  string,
  PropUnsetCb<CE, RS>[]
>;

export type PropChangedCb<CE = unknown, RS = {}> = (
  element: CE,
  changeData: PropChangedData
) => RS;
export type PropChangedCbsObj<CE = unknown, RS = {}> = Record<
  string,
  PropChangedCb<CE, RS>[]
>;

export type EventCb<CE = unknown, RS = {}> = (event: NEvent<CE>) => RS;
export type EventCbsObj<CE = unknown, RS = {}> = Record<
  string,
  EventCb<CE, RS>[]
>;

export type EventDefaultCb<CE = unknown, RS = {}> = (
  event: NEvent<unknown, CE>
) => RS;
export type EventDefaultCbsObj<CE = unknown, RS = {}> = Record<
  string,
  EventCb<CE, RS>[]
>;

// interface CustomFunction2<Args extends any[] = any[], R = any> {
//   _effector: boolean;
//   _effectorSrc: string;
//   (...args: Args): R;
// }

// export interface CustomFunction<Args = any, R = any> extends Function {
//   _effector: boolean;
//   _effectorSrc: string;
//   apply(this: Function, thisArg: any, argArray?: Args): R;
//   call(this: Function, thisArg: any, ...argArray: Args[]): R;
//   bind(this: Function, thisArg: any, ...argArray: Args[]): R;
// }

export type FunctionalMutator<RS, Args extends Array<any> = any[]> = (
  ...args: Args
) => RS;

// NucleusElement Core
export interface PropTypeMap {
  string: string | null;
  number: number | null;
  boolean: boolean;
  array: any[] | null;
  tokens: string[];
  object: Record<string, any> | null;
  element: HTMLElement | null;
  /* TODO
   * https://developer.mozilla.org/en-US/docs/Web/API/CustomStateSet
   * Once `CustomStateSet` is fully accepted in the W3 spec and added to the javascript element.matches(queryselector) method,
   * add a `state` type (or config inside PropConfig like { as: "attr" | "state"})
   * that will toggle an elements state inside its `internals` (e.g. super-input:state(invalid))
   */
}

export type PropConstructor = keyof PropTypeMap;

export interface PropConfig {
  type: PropConstructor;
  notify?: boolean;
  attr?: boolean;
  prop?: string;
  // TODO: need to type this
  defaultValue?: any;
}

export type Obj = Record<string, any>;

export type PropsConfig = Record<string, PropConstructor | PropConfig>;

export type ConfigMirror = {
  tag: keyof HTMLElementTagNameMap;
  // TODO make this typecheck props e.g. keyof Config["props"]
  props: string[];
};

export interface Config {
  tag: string;
  shadow?: ShadowRootMode;
  props: PropsConfig;
  mirror?: ConfigMirror;
  definitionOpts?: ElementDefinitionOptions;
}

export interface PromiseObj {
  promise?: Promise<any>;
  resolve: (value: unknown) => void;
  reject: (reason?: any) => void;
}
export type PromiseMap = Record<string, PromiseObj>;
