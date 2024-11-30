import { isPojo, isPrimitive, LOGGER } from "../common";
import { CommonElement } from "./common-element";
import { Nucleus } from "./nucleus";
import { ENV, PROTECTED_PROP_NAMES } from "./nucleus-constants";
import { NucleusError } from "./nucleus-error";
import { objToAttrs } from "./nucleus-utils";
import type {
  Config,
  ElementMap,
  EventCb,
  EventCbsObj,
  EventDefaultCb,
  EventDefaultCbsObj,
  HelperNucleusMirrorTag,
  LifecycleCb,
  LifecycleCbs,
  PossibleSubState,
  PropChangedCb,
  PropChangedCbsObj,
  PropChangedData,
  PropConfig,
  PropConstructor,
  PropSetCb,
  PropSetCbsObj,
  PropTypeMap,
  PropUnsetCb,
  PropUnsetCbsObj,
  SubState,
  ConstructorNInternal,
  Obj,
} from "./nucleus-types";
import {
  cloneCbStruct,
  functionalMutator,
  getLifecycleHandlers,
  pushPropCallback,
  removePropCallback,
  splicePropCallback,
  invokeLifecycleHandlers,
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
    /* Static */
    static _n_: ConstructorNInternal = {
      getPropsConfig(): PropConfig[] {
        return Object.keys(this.config.props ?? {}).map((p) =>
          this._n_.getPropConfig(p)
        );
      },
      getPropConfig(name: string): PropConfig {
        const val = (this.config.props ?? {})[name];
        if (typeof val === "string") {
          return {
            type: val,
            prop: name,
            attr: isPrimitive(val),
            notify: true,
            defaultValue: undefined,
          };
        } else if (isPojo(val)) {
          return {
            type: val.type,
            prop: name,
            attr: val.attr ?? isPrimitive(val.type),
            notify: val.notify ?? true,
            defaultValue: val.defaultValue ?? undefined,
          };
        } else {
          throw new NucleusError(
            "Incorrect property config: " + JSON.stringify(name)
          );
        }
      },
    };
    static set config(config: Config) {
      Object.keys(config.props ?? {}).forEach((propName) => {
        if (PROTECTED_PROP_NAMES.includes(propName)) {
          throw new NucleusError(
            `Cannot use protected prop name: "${propName}" on element "${config.tag}"`
          );
        }
        if (ENV === "development") {
          const dummyElement = document.createElement("div");
          if (propName in dummyElement) {
            LOGGER.warn(
              `Overriding existing property "${propName}" on element "${config.tag}". Hope you know what you're doing!`
            );
          }
        }
      });
      this._n_.config = config;
    }
    static get config(): Config {
      return this._n_.config;
    }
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
      names: Name,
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
      pushPropCallback(this.onEventCallbacks, names, fn);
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
      pushPropCallback(this.onEventDefaultCallbacks, names, fn);
      return this;
    }
    static offEventDefault(
      names: string | string[],
      fn: EventDefaultCb<CustomElement>
    ) {
      removePropCallback(this.onEventDefaultCallbacks, names, fn);
      return this;
    }

    set mirror(value: MirrorElement) {
      this._n_.mirror = value;
      if (value) {
        this._n_.mirrorProps();
        this._n_.resolvePromise("mirror", value);
      } else {
        delete this._n_.promises.mirror;
        this._n_.initPromise("mirror");
      }
    }
    get mirror(): MirrorElement {
      return this._n_.mirror as MirrorElement;
    }

    /* Instance property getter/setters */
    set data(value: Obj | undefined) {
      if (value) {
        this._n_.data = value;
        const props = objToAttrs(value, { prefix: "data-" });
        Object.entries(props).forEach(([key, val]) =>
          this._n_.setAttr(key, val)
        );
      }
    }
    get data(): Obj | undefined {
      return this._n_.data;
    }

    async onceConstructed(): Promise<void> {
      invokeLifecycleHandlers({
        handlers: FunctionalElement.onConstructedCallbacks,
        args: [this],
      });
    }
    async onceConnected(): Promise<void> {
      Object.entries(FunctionalElement.onEventCallbacks).forEach(
        ([eventName, handlers]) => {
          handlers.forEach((fn) => {
            CommonElement.addListener.apply(this, [
              eventName,
              functionalMutator(this, fn as any, { captureSrc: true }),
            ]);
          });
        }
      );
      Object.entries(FunctionalElement.onEventDefaultCallbacks).forEach(
        ([eventName, handlers]) => {
          handlers.forEach((fn) => {
            CommonElement.addListener.apply(this, [
              eventName,
              functionalMutator(this as unknown as CustomElement, fn, {
                captureSrc: true,
                preValidator: ([e]) => this === e.target && !e.defaultPrevented,
                postValidator: ([e], stateMutation) => {
                  const key = e.type as keyof SubState<CustomElement>;
                  if (
                    stateMutation &&
                    typeof stateMutation === "object" &&
                    key === stateMutation?.emit?.[0]
                  ) {
                    throw new NucleusError(
                      `Cannot emit event in its own onEventDefault handler.`
                    );
                  }
                  return true;
                },
              }),
            ]);
          });
        }
      );
      invokeLifecycleHandlers({
        handlers: FunctionalElement.onConnectedCallbacks,
        args: [this],
      });
    }
    async _triggerOnPropChangeds(changeData: PropChangedData) {
      const handlers = getLifecycleHandlers(
        FunctionalElement.onPropChangedCallbacks,
        changeData.name
      );
      const propName = changeData.name as keyof SubState<CustomElement>;
      invokeLifecycleHandlers({
        handlers,
        args: [this, changeData],
        validator: (mutation) => {
          if (
            mutation &&
            typeof mutation === "object" &&
            propName in mutation
          ) {
            throw new NucleusError(
              `Cannot change prop ${propName as string} in its own onPropChange handler.`
            );
          }
          return true;
        },
      });
    }
    async _triggerOnPropSets(changeData: PropChangedData) {
      const handlers = getLifecycleHandlers(
        FunctionalElement.onPropSetCallbacks,
        changeData.name
      );
      if (!!changeData.newValue) {
        const propName = changeData.name as keyof SubState<CustomElement>;
        invokeLifecycleHandlers({
          handlers,
          args: [this, changeData],
          validator: (mutation) => {
            if (
              mutation &&
              typeof mutation === "object" &&
              mutation[propName]
            ) {
              throw new NucleusError(
                `Cannot set prop ${propName as string} in its own onPropSet handler.`
              );
            }
            return true;
          },
        });
      }
    }
    async _triggerOnPropUnsets(changeData: PropChangedData) {
      const handlers = getLifecycleHandlers(
        FunctionalElement.onPropUnsetCallbacks,
        changeData.name
      );
      
      if (!changeData.newValue) {
        const propName = changeData.name as keyof SubState<CustomElement>;
        invokeLifecycleHandlers({
          handlers,
          args: [this, changeData],
          validator: (mutation) => {
            if (
              mutation &&
              typeof mutation === "object" &&
              propName in mutation &&
              !mutation[propName]
            ) {
              throw new NucleusError(
                `Cannot unset prop ${propName as string} in its own onPropUnset handler.`
              );
            }
            return true;
          },
        });
      }
    }
    async oncePropChanged(name: string, oldValue: unknown, newValue: unknown) {
      const changeData = { name, oldValue, newValue };
      this._triggerOnPropChangeds(changeData);
      this._triggerOnPropSets(changeData);
      this._triggerOnPropUnsets(changeData);
    }
    async onceDisconnected(): Promise<void> {
      invokeLifecycleHandlers({
        handlers: FunctionalElement.onDisconnectedCallbacks,
        args: [this],
      });
    }
  }

  FunctionalElement.config = config;
  return FunctionalElement;
};
