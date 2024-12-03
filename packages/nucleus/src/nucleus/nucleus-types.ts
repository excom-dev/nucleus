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

export type TCommonElement<El extends HTMLElement = HTMLElement> = {
  addListener(
    // TODO use NEvent instead of EventListener args
    ...args: EventListenerArgs<
      FunctionalMutator<El, [NEvent<El, unknown, CustomEvent>]>
    >
  ): void;
  removeListener(
    ...args: EventListenerArgs<
      FunctionalMutator<El, [NEvent<El, unknown, CustomEvent>]>
    >
  ): void;
  addListeners(
    ...args: EventListenerArgs<
      FunctionalMutator<El, [NEvent<El, unknown, CustomEvent>]>
    >[]
  ): void;
  removeListeners(
    ...args: EventListenerArgs<
      FunctionalMutator<El, [NEvent<El, unknown, CustomEvent>]>
    >[]
  ): void;
  toggleListeners(
    ...args: SetEventListenerEntry<
      FunctionalMutator<El, [NEvent<El, unknown, CustomEvent>]>
    >[]
  ): void;
  removeAllListeners(): void;
  internal_disconnectEventListeners(): void;
  internal_reconnectEventListeners(): void;
  emit(...args: EmitArgs): CustomEvent;
  emits(...args: EmitArgs[]): CustomEvent[];
};

type NativeElementFnSignatures<El extends HTMLElement> = {
  [Key in keyof El as El[Key] extends Fn ? Key : never]: El[Key] extends Fn
    ? Parameters<El[Key]>
    : never;
};

type CommonElementFnSignatures<El extends HTMLElement> = {
  [Key in keyof TCommonElement]: Parameters<TCommonElement<El>[Key]>;
};

export type NucleusProperty = {
  // root?: Partial<CE>;
  style?: Partial<CSSStyleDeclaration>;
};

export type SubSubState<ForElement extends HTMLElement> = Partial<
  Omit<ForElement, keyof NativeElementFnSignatures<ForElement>> &
    NativeElementFnSignatures<ForElement> &
    CommonElementFnSignatures<ForElement>
>;
export type SyncReturnSubState<ForElement extends HTMLElement = HTMLElement> =
  | SubSubState<ForElement>
  | undefined
  | false
  | null
  | void
  | string
  | number;

export type SubState<CE extends NucleusElement> = Partial<
  CommonElementFnSignatures<CE>
> & {
  // if the property is a property defined by nuke
  [Key in keyof CE]?: CE[Key] extends never
    ? never
    : Key extends keyof NucleusProperty
    ? NucleusProperty[Key]
    : // if the property is of type HTMLElement, it can be a HTMLElement, SubState, or null
    CE[Key] extends HTMLElement
    ? // <CE[Key]>
      CE[Key] | StateWrappers<SyncReturnSubState<CE[Key]>> | null
    : // if the property is a function on the element itself
    Key extends keyof NativeElementFnSignatures<CE>
    ? NativeElementFnSignatures<CE>[Key]
    : // all other properties, pull from the element itself
      CE[Key];
};

export type SyncReturnState<CE extends NucleusElement> =
  | SubState<CE>
  | undefined
  | false
  | null
  | void
  | string
  | number;

export type StateWrappers<RS = {}> =
  | RS
  | Array<RS>
  | Promise<RS>
  | Array<Promise<RS>>;

export type ReturnState<CE extends NucleusElement> = StateWrappers<
  SyncReturnState<CE>
>;

// TODO: type any as the instance (CE ?)
export type LifecycleCb<CE, RS = {}> = (element: CE) => RS;
export type LifecycleCbs<CE, RS = {}> = LifecycleCb<CE, RS>[];
export type PropSetCb<CE, RS = {}> = (
  element: CE,
  changeData: PropChangedData
) => RS;
export type PropSetCbs<CE, RS = {}> = PropSetCb<CE, RS>[];
export type PropSetCbsObj<CE, RS = {}> = Record<
  string,
  PropSetCbs<CE, RS>
>;

export type PropUnsetCb<CE, RS = {}> = (
  element: CE,
  changeData: PropChangedData
) => RS;
export type PropUnsetCbs<CE, RS = {}> = PropUnsetCb<CE, RS>[];
export type PropUnsetCbsObj<CE, RS = {}> = Record<
  string,
  PropUnsetCbs<CE, RS>
>;

export type PropChangedCb<CE, RS = {}> = (
  element: CE,
  changeData: PropChangedData
) => RS;
export type PropChangedCbs<CE, RS = {}> = PropChangedCb<CE, RS>[];
export type PropChangedCbsObj<CE, RS = {}> = Record<
  string,
  PropChangedCbs<CE, RS>
>;

export type PropCb<CE> =
  | PropSetCb<CE, {}>
  | PropUnsetCb<CE, {}>
  | PropChangedCb<CE, {}>;
export type PropCbsObj<CE> =
  | PropSetCbsObj<CE, {}>
  | PropUnsetCbsObj<CE, {}>
  | PropChangedCbsObj<CE, {}>;

export type EventCb<CE, RS = {}> = (event: NEvent<CE>) => RS;
export type EventCbs<CE, RS = {}> = EventCb<CE, RS>[];
export type EventCbsObj<CE, RS = {}> = Record<
  string,
  EventCbs<CE, RS>
>;

export type EventDefaultCb<CE, RS = {}> = (
  event: NEvent<unknown, CE>
) => RS;
export type EventDefaultCbs<CE, RS = {}> = EventCb<CE, RS>[];
export type EventDefaultCbsObj<CE, RS = {}> = Record<
  string,
  EventCbs<CE, RS>
>;

type Noop = <T, U>(...args: T[]) => U;

export type FunctionalMutator<
  RS,
  Args extends Parameters<Noop> = Parameters<Noop>
> = (...args: Args) => RS;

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

export type NCustomEventInit<CE extends NucleusElement> = CustomEventInit & {
  target?: CE;
};

export type EmitArgs = [
  string,
  NCustomEventInit<NucleusElement>?,
  EventListener?
];

export interface PromiseObj {
  promise?: Promise<any>;
  resolve: (value: unknown) => void;
  reject: (reason?: any) => void;
}
export type PromiseMap = Record<string, PromiseObj>;
