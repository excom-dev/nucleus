import {
  camelToDash,
  dashToCamel,
  isPojo,
  isPrimitive,
  LOGGER,
} from "../common";
import { CommonElement } from "./common-element";
import { Nucleus } from "./nucleus";
import { ENV, PROTECTED_PROP_NAMES } from "./nucleus-constants";
import type NucleusElementType from "./nucleus-element";
import { NucleusError } from "./nucleus-error";
import type {
  Config,
  EventListenerArgs,
  Obj,
  PromiseMap,
  PropChangedData,
  PropConfig,
} from "./nucleus-types";
import {
  attrToProp,
  cloneCbStruct,
  effector,
  getLifecycleHandlers,
  invokeLifecycleHandlers,
  isBuiltInElement,
  pushPropCallback,
  removePropCallback,
  setAttrFromProp,
  splicePropCallback,
  isChildPartialState
} from "./nucleus-utils";

export default class NucleusInternal {
  // these static props are set by subclass.
  // declarations below simply to make TS happy.
  // TODO add typing
  static onConnectedCallbacks: any[];
  static onConstructedCallbacks: any[];
  static onAdoptedCallbacks: any[];
  static onPropSetCallbacks: any;
  static onPropUnsetCallbacks: any;
  static onPropChangedCallbacks: any;
  static onDisconnectedCallbacks: any[];
  static onEventCallbacks: any;
  static onEventDefaultCallbacks: any;

  static NucleusElement: typeof NucleusElementType;

  element: NucleusElementType;
  subClass: typeof NucleusInternal;

  customEventQueue: CustomEvent[] = [];
  eventListeners: EventListenerArgs[] = [];
  disconnectedEventListeners: EventListenerArgs[] = [];
  hasBeenConnected: boolean = false;
  isConnected: boolean = false;
  props: Obj = {};
  promises: PromiseMap = {};
  mirror?: any;

  constructor(element: NucleusElementType) {
    this.element = element;
    this.subClass = this.constructor as unknown as typeof NucleusInternal;
  }

  // Lifecycle methods
  onceConstructed() {
    invokeLifecycleHandlers({
      element: this.element,
      handlers: this.subClass.onConstructedCallbacks,
      args: [this.element],
    });
  }
  onceConnected() {
    Object.entries(this.subClass.onEventCallbacks).forEach(
      ([eventName, handlers]) => {
        // @ts-ignore
        handlers.forEach((fn) => {
          CommonElement.addListener.apply(this.element, [
            eventName,
            effector(this.element, fn as any, { captureSrc: true }),
          ]);
        });
      }
    );
    Object.entries(this.subClass.onEventDefaultCallbacks).forEach(
      ([eventName, handlers]) => {
        // @ts-ignore
        handlers.forEach((fn) => {
          CommonElement.addListener.apply(this.element, [
            eventName,
            effector(this.element, fn, {
              captureSrc: true,
              preValidator: ([e]) =>
                // @ts-ignore
                this.element === e.target && !e.defaultPrevented,
              postValidator: (mutation, [e]) => {
                // @ts-ignore
                const propName = e.type;
                // @ts-ignore
                if (propName === mutation?.emit?.[0]) {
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
      element: this.element,
      handlers: this.subClass.onConnectedCallbacks,
      args: [this.element],
    });
  }
  onceAdopted() {
    invokeLifecycleHandlers({
      element: this.element,
      handlers: this.subClass.onAdoptedCallbacks,
      args: [this.element],
    });
  }
  oncePropChanged(name: string, oldValue: unknown, newValue: unknown, propConfig: PropConfig) {
    const changeData = { name, oldValue, newValue };
    this.triggerOnPropChangeds(changeData, propConfig);
    this.triggerOnPropSets(changeData, propConfig);
    this.triggerOnPropUnsets(changeData, propConfig);
  }
  onceDisconnected() {
    invokeLifecycleHandlers({
      element: this.element,
      handlers: this.subClass.onDisconnectedCallbacks,
      args: [this.element],
    });
  }

  /* Exposed methods for developers */
  static _config: Config;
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
    this._config = config;
  }
  static get config(): Config {
    return this._config;
  }
  static define(
    tag: string = this.config.tag,
    options: ElementDefinitionOptions | undefined = this.config.definitionOpts
  ) {
    if (!customElements.get(tag)) {
      this.NucleusElement.observedAttributes = this.buildObservedAttrs();
      customElements.define(tag, this.NucleusElement, options);
    }
  }
  static extend(conf) {
    // TODO: don't like that we're not cloning the callbacks themselves...
    // but given current design, we have to maintain a reference to the old callbacks for calling .off APIs
    return Object.assign(Nucleus(conf), {
      onConstructedCallbacks: cloneCbStruct(this.onConstructedCallbacks),
      onConnectedCallbacks: cloneCbStruct(this.onConnectedCallbacks),
      onAdoptedCallbacks: cloneCbStruct(this.onAdoptedCallbacks),
      onPropSetCallbacks: cloneCbStruct(this.onPropSetCallbacks),
      onPropUnsetCallbacks: cloneCbStruct(this.onPropUnsetCallbacks),
      onPropChangedCallbacks: cloneCbStruct(this.onPropChangedCallbacks),
      onDisconnectedCallbacks: cloneCbStruct(this.onDisconnectedCallbacks),
      onEventCallbacks: cloneCbStruct(this.onEventCallbacks),
      onEventDefaultCallbacks: cloneCbStruct(this.onEventDefaultCallbacks),
    });
  }
  static onConstructed(fn) {
    this.onConstructedCallbacks.push(fn);
    return this;
  }
  static offConstructed(fn) {
    splicePropCallback(this.onConstructedCallbacks, fn);
    return this;
  }
  static onConnected(fn) {
    this.onConnectedCallbacks.push(fn);
    return this;
  }
  static offConnected(fn) {
    splicePropCallback(this.onConnectedCallbacks, fn);
    return this;
  }
  static onAdopted(fn) {
    this.onAdoptedCallbacks.push(fn);
    return this;
  }
  static offAdopted(fn) {
    splicePropCallback(this.onAdoptedCallbacks, fn);
    return this;
  }
  static onPropSet(names, fn) {
    // below could also be `as string[]`. Forcing for now to fix typing
    pushPropCallback(this.onPropSetCallbacks, names as string, fn);
    return this;
  }
  static offPropSet(names, fn) {
    removePropCallback(this.onPropSetCallbacks, names as string, fn);
    return this;
  }
  static onPropUnset(names, fn) {
    pushPropCallback(this.onPropUnsetCallbacks, names as string, fn);
    return this;
  }
  static offPropUnset(names, fn) {
    removePropCallback(this.onPropUnsetCallbacks, names as string, fn);
    return this;
  }
  static onPropChanged(names, fn) {
    pushPropCallback(this.onPropChangedCallbacks, names as string, fn);
    return this;
  }
  static offPropChanged(names, fn) {
    removePropCallback(this.onPropChangedCallbacks, names as string, fn);
    return this;
  }
  static onDisconnected(fn) {
    this.onDisconnectedCallbacks.push(fn);
    return this;
  }
  static offDisconnected(fn) {
    splicePropCallback(this.onDisconnectedCallbacks, fn);
    return this;
  }
  static onEvent(names, fn) {
    pushPropCallback(this.onEventCallbacks, names, fn);
    return this;
  }
  static offEvent(names, fn) {
    removePropCallback(this.onEventCallbacks, names, fn);
    return this;
  }
  static onEventDefault(names, fn) {
    pushPropCallback(this.onEventDefaultCallbacks, names, fn);
    return this;
  }
  static offEventDefault(names, fn) {
    removePropCallback(this.onEventDefaultCallbacks, names, fn);
    return this;
  }
  static getPropsConfig() {
    return Object.keys(this.config.props ?? {}).map((p) =>
      this.getPropConfig(p)
    );
  }
  static getPropConfig(name) {
    const val = (this.config.props ?? {})[name];
    if (typeof val === "string") {
      return {
        type: val,
        prop: name,
        attr: isPrimitive(val),
        notify: val !== "effector",
        defaultValue: undefined,
      };
    } else if (isPojo(val)) {
      return {
        type: val.type,
        prop: name,
        attr: val.attr ?? isPrimitive(val.type),
        notify: val.notify ?? val.type !== "effector",
        defaultValue: val.defaultValue ?? undefined,
      };
    } else {
      throw new NucleusError(
        "Incorrect property config: " + JSON.stringify(name)
      );
    }
  }
  private static buildObservedAttrs() {
    const allLifecycleProps = [
      ...Object.keys(this.onPropSetCallbacks),
      ...Object.keys(this.onPropUnsetCallbacks),
      ...Object.keys(this.onPropChangedCallbacks),
    ];
    return Object.keys(this.config.props ?? {})
      .filter((t) => {
        // do not observe attr if no prop callbacks are registered for it
        if (!allLifecycleProps.includes(t)) {
          return false;
        }
        const propConfig = this.getPropConfig(t);
        return (
          isPrimitive(propConfig.type) && propConfig.notify && propConfig.attr
        );
      })
      .concat(this.config.mirror?.props ?? [])
      .map((p) => camelToDash(p));
  }
  getAttrs() {
    const propsConfig: PropConfig[] = this.subClass.getPropsConfig();
    return propsConfig
      .filter((p) => p.attr)
      .map((p) => {
        const attrName = camelToDash(p.prop);
        return this.element.hasAttribute(attrName)
          ? {
              [attrName]: this.element.getAttribute(attrName),
            }
          : {};
      })
      .reduce((acc, val) => ({ ...acc, ...val }), {});
  }
  setAttr(
    name: string,
    value: string | null | undefined | unknown,
    type = this.subClass.getPropConfig(dashToCamel(name)).type
  ) {
    setAttrFromProp(this.element, name, value, type);
  }
  getProp(
    name: string,
    propConfig: PropConfig = this.subClass.getPropConfig(name)
  ) {
    if (propConfig.attr) {
      const attrName = camelToDash(name);
      const attr = this.element.getAttribute(attrName);
      return attrToProp(attr, propConfig.type);
    } else {
      return this.props[name];
    }
  }
  setProp(
    name: string,
    value: unknown,
    propConfig = this.subClass.getPropConfig(name)
  ) {
    const attrName = camelToDash(name);
    const oldVal = this.getProp(name, propConfig);
    if (value !== oldVal) {
      if (propConfig.attr) {
        this.setAttr(attrName, value, propConfig.type);
      } else {
        const oldVal = this.props[name] === undefined ? null : this.props[name];
        if (oldVal !== value) {
          if (propConfig.type === "element") {
            if (value !== null) {
              this.resolvePromise("element_" + name, value);
              this.props[name] = value;
            } else {
              // if removing reference to element, delete promise and re-init
              delete this.promises["element_" + name];
              this.initPromise("element_" + name);
              this.props[name] = value;
            }
          } else if (propConfig.type === "effector") {
            this.props[name] = effector(this.element, value as () => void);
          } else {
            this.props[name] = value;
          }
          if (propConfig.notify) {
            this.mirrorProp(name);
            this.oncePropChanged?.(name, oldVal, value, propConfig);
          }
        }
      }
    }
  }

  // Nucleus use only
  static setup(config: Config, NucleusElement: typeof NucleusElementType) {
    this.config = config;
    this.onConnectedCallbacks = [];
    this.onConstructedCallbacks = [];
    this.onAdoptedCallbacks = [];
    this.onPropSetCallbacks = {};
    this.onPropUnsetCallbacks = {};
    this.onPropChangedCallbacks = {};
    this.onDisconnectedCallbacks = [];
    this.onEventCallbacks = {};
    this.onEventDefaultCallbacks = {};
    // setup element and associate
    NucleusElement.NucleusInternal = this;
    this.NucleusElement = NucleusElement;
  }
  private triggerOnPropChangeds(changeData: PropChangedData, propConfig: PropConfig) {
    const propName = changeData.name;
    invokeLifecycleHandlers({
      element: this.element,
      handlers: getLifecycleHandlers(
        this.subClass.onPropChangedCallbacks,
        changeData.name
      ),
      args: [this.element, changeData],
      validator: (mutation) => {
        if (propName in mutation && !isChildPartialState(mutation[propName], propConfig)) {
          throw new NucleusError(
            `Cannot change prop ${propName} in its own onPropChanged handler.`
          );
        }
        return true;
      },
    });
  }
  private triggerOnPropSets(changeData: PropChangedData, propConfig: PropConfig) {
    if (!!changeData.newValue) {
      const propName = changeData.name;
      invokeLifecycleHandlers({
        element: this.element,
        handlers: getLifecycleHandlers(
          this.subClass.onPropSetCallbacks,
          changeData.name
        ),
        args: [this.element, changeData],
        validator: (mutation) => {
          // partial state of child elements allowed in own handlers. e.g. .onPropSet("myElement", () => ({myElement: {addListener: [...]}}))
          if (mutation[propName] && !isChildPartialState(mutation[propName], propConfig)) {
            throw new NucleusError(
              `Cannot set prop ${propName} in its own onPropSet handler.`
            );
          }
          return true;
        },
      });
    }
  }
  private triggerOnPropUnsets(changeData: PropChangedData, propConfig: PropConfig) {
    if (!changeData.newValue) {
      const propName = changeData.name;
      invokeLifecycleHandlers({
        element: this.element,
        handlers: getLifecycleHandlers(
          this.subClass.onPropUnsetCallbacks,
          changeData.name
        ),
        args: [this.element, changeData],
        validator: (mutation) => {
          if (propName in mutation && !mutation[propName] && !isChildPartialState(mutation[propName], propConfig)) {
            throw new NucleusError(
              `Cannot unset prop ${propName} in its own onPropUnset handler.`
            );
          }
          return true;
        },
      });
    }
  }

  /* Should only be used by NucleusElementType */
  reconnectListeners() {
    // Reconnect listeners in scenario where element is disconnected and reconnected
    // Also reconnects listeners for linked, built-in elements
    CommonElement.internal_reconnectEventListeners.apply(this.element, []);
    // @ts-ignore
    [...Object.values(this.props), this.element.mirror]
      .filter(isBuiltInElement)
      .forEach((el) => {
        CommonElement.internal_reconnectEventListeners.apply(el, []);
      });
  }
  disconnectListeners() {
    // Disconnect all listeners to prevent memory leaks
    // Also disconnects listeners for linked, built-in elements
    CommonElement.internal_disconnectEventListeners.apply(this.element, []);
    // @ts-ignore
    [...Object.values(this.props), this.element.mirror]
      .filter(isBuiltInElement)
      .forEach((el) => {
        CommonElement.internal_disconnectEventListeners.apply(el, []);
      });
  }
  initPromise(name: string) {
    if (!this.promises[name]) {
      const promise = new Promise((resolve, reject) => {
        this.promises[name] = {
          resolve,
          reject,
        };
      });
      this.promises[name].promise = promise;
    }
  }
  resolvePromise(name: string, value: unknown) {
    this.promises[name].resolve(value);
  }
  // TODO unused right now
  rejectPromise(name: string, reason: unknown) {
    // so far, this method is not used
    this.promises[name].reject(reason);
  }
  mirrorProp(name: string) {
    if (
      // mirror is defined by subclass
      // @ts-ignore
      this.element.mirror &&
      this.subClass.config.mirror?.props.includes(name) &&
      this.element[name] !== null
    ) {
      // @ts-ignore
      if (this.element.mirror) {
        // @ts-ignore
        this.element.mirror[name] = this.element[name];
      } else {
        this.promises.mirror.promise?.then(() => {
          // @ts-ignore
          this.element.mirror[name] = this.element[name];
        });
      }
    }
  }
  mirrorProps() {
    // TODO this logic should technically be put behind a promise like above,
    // but it may not be functionally necessary since `mirrorProps` is guaranteed
    // to be called after mirror is set
    // @ts-ignore
    if (this.element.mirror && this.subClass.config.mirror?.props) {
      Object.assign(
        // @ts-ignore
        this.element.mirror,
        ...this.subClass.config.mirror?.props.map((p) =>
          this.element[p as keyof Config["props"]] !== null
            ? {
                [p]: this.element[p as keyof Config["props"]],
              }
            : {}
        )
      );
    }
  }
}
