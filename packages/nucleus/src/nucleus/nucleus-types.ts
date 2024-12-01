import type { NucleusCore } from "./nucleus-core";

export interface ConstructorNInternal {
  config?: Config;
  getPropsConfig(): PropConfig[];
  getPropConfig(name: string): PropConfig;
}

export interface PropChangedData {
  name: string;
  oldValue: any;
  newValue: any;
}

// type NonNullableKeys<T extends object, K extends keyof T> = NonNullable<
//   Pick<T, K>
// > &
//   Omit<T, K>;

// type RemoveNullFromValueUnion<T extends object, K extends keyof T> =
//   (Pick<T, K> & Omit<T, K>) extends
//   infer O ? { [P in keyof O]: Exclude<O[P], null> } : never;
// type RemoveNullFromValueUnion<T extends object, K extends keyof T> = {
//   [Key in keyof T]: T[Key];
// } & { [Key in K]: Exclude<T[Key], null> };
// type RequireKeys<T extends object, K extends keyof T> =
//   Required<Pick<T, K>> & Omit<T, K>;

// type StateToFns<CE extends NucleusCore> = {
//   -readonly [Key in keyof NucleusCore]: PropTypeMap<CE>[Props[Key]];
// };

// type FunctionsFromUnion = Extract<string | number | (() => void), Function>;
// type OmitNever<T> = { [K in keyof T as T[K] extends never ? never : K]: T[K] };
type Fn = (...args: any) => any;

export type TCommonElement<El = HTMLElement> = {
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

type NativeElementFnSignatures<El = NucleusCore> = {
  [Key in keyof El as El[Key] extends Fn ? Key : never]: El[Key] extends Fn
    ? Parameters<El[Key]>
    : never;
};

// TODO bring back event listener typing from inside
// type CommonElementFnSignatures<El = NucleusCore> = {
//   [Key in keyof TCommonElement]: TCommonElement<El>[Key] extends Fn
//     ? Parameters<TCommonElement<El>[Key]>
//     : never;
// };
type CommonElementFnSignatures<El = NucleusCore> = {
  [Key in keyof TCommonElement]: any;
};

export interface ElementMap {
  default: HTMLElement;
  summary: HTMLElement;
  input: HTMLInputElement;
  form: HTMLFormElement;
  button: HTMLButtonElement;
  select: HTMLSelectElement;
  option: HTMLOptionElement;
  label: HTMLLabelElement;
  textarea: HTMLTextAreaElement;
  progress: HTMLProgressElement;
  meter: HTMLMeterElement;
  output: HTMLOutputElement;
  fieldset: HTMLFieldSetElement;
  legend: HTMLLegendElement;
  details: HTMLDetailsElement;
  dialog: HTMLDialogElement;
  menu: HTMLMenuElement;
  optgroup: HTMLOptGroupElement;
  datalist: HTMLDataListElement;
  time: HTMLTimeElement;
  track: HTMLTrackElement;
  source: HTMLSourceElement;
  audio: HTMLAudioElement;
  video: HTMLVideoElement;
  img: HTMLImageElement;
  iframe: HTMLIFrameElement;
  embed: HTMLEmbedElement;
  object: HTMLObjectElement;
  param: HTMLParamElement;
  area: HTMLAreaElement;
  map: HTMLMapElement;
  canvas: HTMLCanvasElement;
  script: HTMLScriptElement;
  style: HTMLStyleElement;
  link: HTMLLinkElement;
  meta: HTMLMetaElement;
  base: HTMLBaseElement;
  title: HTMLTitleElement;
  head: HTMLHeadElement;
  body: HTMLBodyElement;
  html: HTMLHtmlElement;
}

export type NucleusProperty<MirrorTag extends keyof ElementMap = "default"> = {
  // root?: Partial<CE>;
  style?: Partial<CSSStyleDeclaration>;
  mirror?: ElementMap[MirrorTag] | ReturnSubSubState<ElementMap[MirrorTag]>;
};

export type HelperNucleusMirrorTag<Conf extends Config> =
  Conf["mirror"] extends ConfigMirror
    ? Conf["mirror"]["tag"] extends keyof ElementMap
      ? Conf["mirror"]["tag"]
      : "default"
    : "default";

export type HelperMirrorTag<CustomElement = NucleusCore> =
  CustomElement extends NucleusCore
    ? HelperNucleusMirrorTag<CustomElement["config"]>
    : "default";

// export type AddPartialChildElements<CE extends HTMLElement> = {
//   [Key in keyof CE]: CE[Key] extends HTMLElement
//     ? SubState<CE[Key]> | null
//     : CE[Key];
// };

// export type SubStateX<CE extends HTMLElement> = Partial<
//   // HTMLElement & NucleusElement properties
//   Omit<
//     // AddPartialChildElements<>
//     CE,
//     keyof CommonElementFnSignatures | keyof NucleusProperty<CE>
//   > &
//     // NucleusCore & HTMLElement properties
//     Omit<CommonElementFnSignatures, keyof NucleusProperty<CE>> &
//     // Special properties with divergent logic
//     NucleusProperty<CE>
// >;

export type SubSubState<ForElement = HTMLElement> = Partial<
  /*
    e.g. if "form" mirror:
    { mirror: { submit: [] } }
    submit signature needs to be removed from element and replaced with array-ized signature
  */
  Omit<ForElement, keyof NativeElementFnSignatures<ForElement>> &
    NativeElementFnSignatures<ForElement> &
    CommonElementFnSignatures<ForElement>
>;
export type PossibleSubSubState<ForElement> =
  | SubSubState<ForElement>
  | undefined
  | false
  | null
  | void
  | string
  | number;
export type ReturnSubSubState<ForElement = HTMLElement> =
  | PossibleSubSubState<ForElement>
  | Promise<PossibleSubSubState<ForElement>>;
// & {
//   // if the property is an HTMLElement, it can be a SubState or null
//   [Key in keyof CE]?: Key extends keyof CommonElementFnSignatures
//     ? CommonElementFnSignatures[Key]
//     : // all other properties, pull from the element itself
//       CE[Key];
// };

export type SubState<CE = NucleusCore> = Partial<CommonElementFnSignatures<CE>> & {
  mirror?: NucleusProperty<HelperMirrorTag<CE>>["mirror"];
} & {
  // if the property is a property defined by nuke
  [Key in keyof CE]?: Key extends keyof NucleusProperty
    ? NucleusProperty<HelperMirrorTag<CE>>[Key]
    : // if the property is of type HTMLElement, it can be a HTMLElement, SubState, or null
    CE[Key] extends HTMLElement
    ? HTMLElement | SubSubState | null
    : // if the property is a function on the element itself
    Key extends keyof NativeElementFnSignatures<CE>
    ? NativeElementFnSignatures<CE>[Key]
    : // all other properties, pull from the element itself
      CE[Key];
};

// export type SubState<CE extends NucleusCore> = (_SubState<CE> & Partial<Record<string, UnrecognizedKey>>) | _SubState<CE>;

export type PossibleSubState<CE = NucleusCore> =
  | SubState<CE>
  | undefined
  | false
  | null
  | void
  | string
  | number;

export type ReturnState<CE = NucleusCore> =
  | PossibleSubState<CE>
  | Array<PossibleSubState<CE>>
  | Promise<PossibleSubState<CE>>
  | Array<Promise<PossibleSubState<CE>>>;
// TODO: type any as the instance (CE ?)
export type LifecycleCb<CE = NucleusCore> = (element: CE) => ReturnState<CE>;
export type LifecycleCbs<CE = NucleusCore> = LifecycleCb<CE>[];
export type PropSetCb<CE = NucleusCore> = (
  element: CE,
  changeData: PropChangedData
) => ReturnState<CE>;
export type PropSetCbs<CE = NucleusCore> = PropSetCb<CE>[];
export type PropSetCbsObj<CE = NucleusCore> = Record<string, PropSetCbs<CE>>;

export type PropUnsetCb<CE = NucleusCore> = (
  element: CE,
  changeData: PropChangedData
) => ReturnState<CE>;
export type PropUnsetCbs<CE = NucleusCore> = PropUnsetCb<CE>[];
export type PropUnsetCbsObj<CE = NucleusCore> = Record<string, PropUnsetCbs<CE>>;

export type PropChangedCb<CE = NucleusCore> = (
  element: CE,
  changeData: PropChangedData
) => ReturnState<CE>;
export type PropChangedCbs<CE = NucleusCore> = PropChangedCb<CE>[];
export type PropChangedCbsObj<CE = NucleusCore> = Record<
  string,
  PropChangedCbs<CE>
>;

export type PropCb<CE extends NucleusCore> =
  | PropSetCb<CE>
  | PropUnsetCb<CE>
  | PropChangedCb<CE>;
export type PropCbs<CE extends NucleusCore> =
  | PropSetCbs<CE>
  | PropUnsetCbs<CE>
  | PropChangedCbs<CE>;
export type PropCbsObj<CE extends NucleusCore> =
  | PropSetCbsObj<CE>
  | PropUnsetCbsObj<CE>
  | PropChangedCbsObj<CE>;

export type EventCb<CE extends NucleusCore> = (
  event: NEvent<CE>
) => ReturnState<CE>;
export type EventCbs<CE extends NucleusCore> = EventCb<CE>[];
export type EventCbsObj<CE extends NucleusCore> = Record<string, EventCbs<CE>>;

export type EventDefaultCb<CE extends NucleusCore> = (
  event: NEvent<unknown, CE>
) => ReturnState<CE>;
export type EventDefaultCbs<CE extends NucleusCore> = EventCb<CE>[];
export type EventDefaultCbsObj<CE extends NucleusCore> = Record<
  string,
  EventCbs<CE>
>;

type Noop = <T, U>(...args: T[]) => U;

export type FunctionalMutator<
  CE = NucleusCore,
  Args extends Parameters<Noop> = Parameters<Noop>
> = (...args: Args) => ReturnState<CE>;

// NucleusCore Core
export interface PropTypeMap<CE extends NucleusCore> {
  string: string | null;
  number: number | null;
  boolean: boolean;
  array: any[] | null;
  tokens: string[];
  object: Record<string, any> | null;
  element: ElementMap[HelperMirrorTag<CE>];
  /* TODO
   * https://developer.mozilla.org/en-US/docs/Web/API/CustomStateSet
   * Once `CustomStateSet` is fully accepted in the W3 spec and added to the javascript element.matches(queryselector) method,
   * add a `state` type (or config inside PropConfig like { as: "attr" | "state"})
   * that will toggle an elements state inside its `internals` (e.g. super-input:state(invalid))
   */
}

export type PropConstructor = keyof PropTypeMap<NucleusCore>;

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
  tag: keyof ElementMap;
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

// TODO replace all instances of EventListener with NEventListener?
export interface NEventListener<CE> {
  (evt: NEvent<CE>): void;
}

// Args are
// CE = CustomElement (required, always used for return type, used as custom element param by default)
// E = Event (optional, defaults to CustomEvent where currentTarget is CE)
export type NListener<
  CE,
  E extends NEvent<any, any, any> | null = null
> = FunctionalMutator<
  CE,
  E extends null ? [NEvent<CE, unknown, CustomEvent>] : [E]
>;

export interface NListeners<CE> {
  [key: string]: NEventListener<CE>;
}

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

export type NCustomEventInit<CE extends NucleusCore> = CustomEventInit & {
  target?: CE;
};

export type EmitArgs = [string, NCustomEventInit<NucleusCore>?, EventListener?];

export interface PromiseObj {
  promise?: Promise<any>;
  resolve: (value: unknown) => void;
  reject: (reason?: any) => void;
}
export type PromiseMap = Record<string, PromiseObj>;
