import { CommonElement } from "./common-element";
import { Nucleus } from "./nucleus";
import { NucleusError } from "./nucleus-error";
import type {
  Config,
  EventCb,
  EventCbsObj,
  EventDefaultCb,
  EventDefaultCbsObj,
  LifecycleCb,
  LifecycleCbs,
  NEvent,
  PossibleSubState,
  PropChangedCb,
  PropChangedCbsObj,
  PropChangedData,
  PropConstructor,
  PropSetCb,
  PropSetCbsObj,
  PropUnsetCb,
  PropUnsetCbsObj,
  SubState,
  PropTypeMap,
  PropConfig,
  ElementMap,
  HelperNucleusMirrorTag,
  ReturnState,
} from "./nucleus-types";
import {
  cloneCbStruct,
  getLifecycleHandlers,
  processStateMutation,
  pushPropCallback,
  removePropCallback,
  splicePropCallback,
} from "./nuke-utils";

interface DefaultCustomTypes {}

export type GuaranteedFields<T> = {
  [P in keyof T]: NonNullable<T[P]>;
};

export type GuaranteedField<T, K extends keyof T> = T &
  GuaranteedFields<Pick<T, K>>;

export type NullFields<T> = {
  [P in keyof T]: null;
};

interface CEL {}

export type NullField<T, K extends keyof T> = T & GuaranteedFields<Pick<T, K>>;

export const Nuke = <
  CtrCustomTypes extends DefaultCustomTypes = DefaultCustomTypes,
  CtrConfig extends Config = Config
>(
  config: CtrConfig
) => {
  type _PropTypeMap = PropTypeMap<CustomElement>;
  type Conf = typeof config;
  type P = Conf["props"];
  type Props = Omit<
    {
      [Name in keyof P]: P[Name] extends PropConstructor
        ? _PropTypeMap[P[Name]]
        : P[Name] extends PropConfig
        ? _PropTypeMap[P[Name]["type"]]
        : never;
    },
    keyof CtrCustomTypes
  > &
    CtrCustomTypes;
  type CustomElement = Props & { config: Conf } & FunctionalElement;
  type PropName = keyof Props;
  type OneOrManyPropNames = PropName | Array<PropName>;

  type MirrorElement = ElementMap[HelperNucleusMirrorTag<Conf>];

  class FunctionalElement extends Nucleus {
    static props() {
      // TODO temporary to test export of types
      return config.props as unknown as Props;
    }
    static create() {
      return new this() as FunctionalElement & { config: Conf } & Props;
    }
    static onConnectedCallbacks: LifecycleCbs<CustomElement> = [];
    static onConstructedCallbacks: LifecycleCbs<CustomElement> = [];
    static onPropSetCallbacks: PropSetCbsObj<CustomElement> = {};
    static onPropUnsetCallbacks: PropUnsetCbsObj<CustomElement> = {};
    static onPropChangedCallbacks: PropChangedCbsObj<CustomElement> = {};
    static onDisconnectedCallbacks: LifecycleCbs<CustomElement> = [];
    static onEventCallbacks: EventCbsObj<CustomElement> = {};
    static onEventDefaultCallbacks: EventDefaultCbsObj<CustomElement> = {};
    static extend<CT extends DefaultCustomTypes, A extends CtrConfig>(conf: A) {
      // TODO: don't like that we're not cloning the callbacks themselves...
      // but given current design, we have to maintain a reference to the old callbacks for calling .off APIs
      return Object.assign(Nuke<CT, A>(conf), {
        onConnectedCallbacks: cloneCbStruct(this.onConnectedCallbacks),
        onConstructedCallbacks: cloneCbStruct(this.onConstructedCallbacks),
        onPropSetCallbacks: cloneCbStruct(this.onPropSetCallbacks),
        onPropUnsetCallbacks: cloneCbStruct(this.onPropUnsetCallbacks),
        onPropChangedCallbacks: cloneCbStruct(this.onPropChangedCallbacks),
        onDisconnectedCallbacks: cloneCbStruct(this.onDisconnectedCallbacks),
        onEventCallbacks: cloneCbStruct(this.onEventCallbacks),
        onEventDefaultCallbacks: cloneCbStruct(this.onEventDefaultCallbacks),
      });
    }
    static onConnected(fn: LifecycleCb<CustomElement>) {
      this.onConnectedCallbacks.push(fn);
      return this;
    }
    static offConnected(fn: LifecycleCb<CustomElement>) {
      splicePropCallback(this.onConnectedCallbacks, fn);
      return this;
    }
    static onConstructed(fn: LifecycleCb<CustomElement>) {
      this.onConstructedCallbacks.push(fn);
      return this;
    }
    static offConstructed(fn: LifecycleCb<CustomElement>) {
      splicePropCallback(this.onConstructedCallbacks, fn);
      return this;
    }
    // FEATURE: guaranteed prop
    // <Name extends PropName>   ... names: Name ... PropSetCb<Name, CustomElement>)
    static onPropSet<Name extends OneOrManyPropNames>(
      names: Name,
      // TS constraint below checks if names is a single string, so it can guarantee that the callback will receive that non-nullable field
      fn: PropSetCb<
        Name extends PropName
          ? GuaranteedField<CustomElement, Name>
          : CustomElement
      >
    ) {
      // below could also be `as string[]`. Forcing for now to fix typing
      pushPropCallback(this.onPropSetCallbacks, names as string, fn);
      return this;
    }
    static offPropSet(names: OneOrManyPropNames, fn: PropSetCb<CustomElement>) {
      removePropCallback(this.onPropSetCallbacks, names as string, fn);
      return this;
    }
    static onPropUnset<Name extends OneOrManyPropNames>(
      names: OneOrManyPropNames,
      fn: PropUnsetCb<
        Name extends PropName
          ? // TODO overriding this field to null doesn't work.
            NullField<CustomElement, Name>
          : CustomElement
      >
    ) {
      pushPropCallback(this.onPropUnsetCallbacks, names as string, fn);
      return this;
    }
    static offPropUnset(
      names: OneOrManyPropNames,
      fn: PropUnsetCb<CustomElement>
    ) {
      removePropCallback(this.onPropUnsetCallbacks, names as string, fn);
      return this;
    }
    static onPropChanged(
      names: OneOrManyPropNames,
      fn: PropChangedCb<CustomElement>
    ) {
      pushPropCallback(this.onPropChangedCallbacks, names as string, fn);
      return this;
    }
    static offPropChanged(
      names: OneOrManyPropNames,
      fn: PropChangedCb<CustomElement>
    ) {
      removePropCallback(this.onPropChangedCallbacks, names as string, fn);
      return this;
    }
    static onDisconnected(fn: LifecycleCb<CustomElement>) {
      this.onDisconnectedCallbacks.push(fn);
      return this;
    }
    static offDisconnected(fn: LifecycleCb<CustomElement>) {
      splicePropCallback(this.onDisconnectedCallbacks, fn);
      return this;
    }
    static onEvent(names: string | string[], fn: EventCb<CustomElement>) {
      pushPropCallback(this.onEventCallbacks, names, (async (e) => {
        const { currentTarget } = e;
        const returnedMutation = fn(e);
        const stateMutation = (
          returnedMutation instanceof Promise
            ? await returnedMutation
            : returnedMutation
        ) as PossibleSubState<CustomElement>;
        if (stateMutation)
          processStateMutation(
            currentTarget as CustomElement,
            stateMutation as any
          );
      }) as EventCb<CustomElement>);
      return this;
    }
    static offEvent(names: string | string[], fn: EventCb<CustomElement>) {
      removePropCallback(this.onEventCallbacks, names, fn);
      return this;
    }
    static onEventDefault(
      names: string | string[],
      fn: EventDefaultCb<CustomElement>
    ) {
      pushPropCallback(this.onEventDefaultCallbacks, names, async (e) => {
        // TODO no guarantee that the target is the right CustomElement.
        // this means this mutation could be called on any element,
        // not just the CustomElement. This will be an issue with
        // event bubbling. Normally this would be fixed
        // by comparing `e.target` to `this`, but we don't have
        // access to the instance here.
        if (!e.defaultPrevented) {
          const { target } = e;
          const returnedMutation = fn(e);
          const stateMutation = (
            returnedMutation instanceof Promise
              ? await returnedMutation
              : returnedMutation
          ) as PossibleSubState<CustomElement>;
          const key = e.type as keyof SubState<CustomElement>;
          if (
            stateMutation &&
            typeof stateMutation === "object" &&
            key === stateMutation?.emit?.[0]
          ) {
            throw new NucleusError(
              `Cannot emit ${e.type} event in its own onEventDefault handler.`
            );
          }
          if (stateMutation) processStateMutation(target, stateMutation as any);
        }
      });
      return this;
    }
    static offEventDefault(
      names: string | string[],
      fn: EventDefaultCb<CustomElement>
    ) {
      removePropCallback(this.onEventDefaultCallbacks, names, fn);
      return this;
    }

    _mirror?: MirrorElement;
    set mirror(value: MirrorElement) {
      this._mirror = value;
      if (value) {
        this._mirrorProps();
        this._resolvePromise("mirror", value);
      } else {
        delete this._promises.mirror;
        this._initPromise("mirror");
      }
    }
    get mirror(): MirrorElement {
      return this._mirror as MirrorElement;
    }

    async onceConstructed(): Promise<void> {
      for (const fn of FunctionalElement.onConstructedCallbacks) {
        const returnedMutation = fn(this as unknown as CustomElement);
        const stateMutation = (
          returnedMutation instanceof Promise
            ? await returnedMutation
            : returnedMutation
        ) as PossibleSubState<CustomElement>;
        if (stateMutation) processStateMutation(this, stateMutation as any);
      }
    }
    async onceConnected(): Promise<void> {
      Object.entries(FunctionalElement.onEventCallbacks)
        .concat(Object.entries(FunctionalElement.onEventDefaultCallbacks))
        .forEach(([eventName, handlers]) => {
          handlers.forEach((fn) => {
            CommonElement.addListener.apply(this, [eventName, fn as any]);
          });
        });
      for (const fn of FunctionalElement.onConnectedCallbacks) {
        const returnedMutation = fn(this as unknown as CustomElement);
        const stateMutation = (
          returnedMutation instanceof Promise
            ? await returnedMutation
            : returnedMutation
        ) as PossibleSubState<CustomElement>;
        if (stateMutation) processStateMutation(this, stateMutation as any);
      }
    }
    async _triggerOnPropChangeds(changeData: PropChangedData) {
      const handlers = getLifecycleHandlers(
        FunctionalElement.onPropChangedCallbacks,
        changeData.name
      );
      for (const fn of handlers) {
        const returnedMutation = fn(
          this as unknown as CustomElement,
          changeData
        );
        const stateMutation = (
          returnedMutation?.constructor.name === "Promise"
            ? await returnedMutation
            : returnedMutation
        ) as PossibleSubState<CustomElement>;
        const key = changeData.name as keyof SubState<CustomElement>;
        if (
          stateMutation &&
          typeof stateMutation === "object" &&
          key in stateMutation
        ) {
          throw new NucleusError(
            `Cannot change prop ${changeData.name} in its own onPropChange handler.`
          );
        }
        if (stateMutation) processStateMutation(this, stateMutation as any);
      }
    }
    async _triggerOnPropSets(changeData: PropChangedData) {
      const handlers = getLifecycleHandlers(
        FunctionalElement.onPropSetCallbacks,
        changeData.name
      );
      for (const fn of handlers) {
        const returnedMutation =
          !!changeData.newValue &&
          fn(this as unknown as CustomElement, changeData);
        const stateMutation = (
          returnedMutation?.constructor.name === "Promise"
            ? await returnedMutation
            : returnedMutation
        ) as PossibleSubState<CustomElement>;
        const key = changeData.name as keyof SubState<CustomElement>;
        if (
          stateMutation &&
          typeof stateMutation === "object" &&
          stateMutation[key]
        ) {
          throw new NucleusError(
            `Cannot set prop ${changeData.name} in its own onPropSet handler.`
          );
        }
        if (stateMutation) processStateMutation(this, stateMutation as any);
      }
    }
    async _triggerOnPropUnsets(changeData: PropChangedData) {
      const handlers = getLifecycleHandlers(
        FunctionalElement.onPropUnsetCallbacks,
        changeData.name
      );
      for (const fn of handlers) {
        const returnedMutation =
          !changeData.newValue &&
          fn(this as unknown as CustomElement, changeData);
        const stateMutation = (
          returnedMutation?.constructor.name === "Promise"
            ? await returnedMutation
            : returnedMutation
        ) as PossibleSubState<CustomElement>;
        const key = changeData.name as keyof SubState<CustomElement>;
        if (
          stateMutation &&
          typeof stateMutation === "object" &&
          key in stateMutation &&
          !stateMutation[key]
        ) {
          throw new NucleusError(
            `Cannot unset prop ${changeData.name} in its own onPropUnset handler.`
          );
        }
        if (stateMutation) processStateMutation(this, stateMutation as any);
      }
    }
    async oncePropChanged(name: string, oldValue: unknown, newValue: unknown) {
      const changeData = { name, oldValue, newValue };
      this._triggerOnPropChangeds(changeData);
      this._triggerOnPropSets(changeData);
      this._triggerOnPropUnsets(changeData);
    }
    async onceDisconnected(): Promise<void> {
      for (const fn of FunctionalElement.onDisconnectedCallbacks) {
        const returnedMutation = fn(this as unknown as CustomElement);
        const stateMutation = (
          returnedMutation instanceof Promise
            ? await returnedMutation
            : returnedMutation
        ) as PossibleSubState<CustomElement>;
        if (stateMutation) processStateMutation(this, stateMutation as any);
      }
    }
  }

  FunctionalElement.config = config;
  return FunctionalElement;
};
