import {
  camelToDash,
  dashToCamel,
  isPrimitive,
  isPojo,
  LOGGER,
} from "../common";
import { ENV, PROTECTED_PROP_NAMES } from "./nucleus-constants";
import { NucleusError } from "./nucleus-error";
import type {
  Config,
  EventListenerArgs,
  NListeners,
  Obj,
  PropConfig,
  PromiseMap,
  ElementMap,
  HelperMirrorTag,
} from "./nucleus-types";
import {
  attrToProp,
  isNullish,
  objToAttrs,
  setAttrFromProp,
  tc,
  isBuiltInElement,
} from "./nucleus-utils";
import { CommonElement } from "./common-element";

export class Nucleus extends HTMLElement {
  // TODO `implements` not doing anything, noop methods below get around TS's implements bs
  listeners?: NListeners<typeof Nucleus>;
  onceConstructed() {}
  onceConnected() {}
  onceAdopted() {}
  onceDisconnected() {}
  oncePropChanged(_: string, __: any, ___: any) {}

  // TODO below type only for type compatibility with Nucleus
  // subclass-defined properties

  // private properties used by Nucleus
  // below is workaround to make TS happy
  _constructor: typeof Nucleus = this.constructor as typeof Nucleus;
  static _config: Config;
  _customEventQueue: CustomEvent[] = [];
  _eventListeners: EventListenerArgs[] = [];
  _disconnectedEventListeners: EventListenerArgs[] = [];
  _hasBeenConnected: boolean = false;
  _isConnected: boolean = false;
  _props: Obj = {};
  _data?: Obj;
  _promises: PromiseMap = {};

  // developer accessible properties
  config: Config = this._constructor.config;
  root: ShadowRoot | Nucleus = this.config.shadow
    ? this.attachShadow({ mode: this.config.shadow })
    : this;
  // TODO in constructor for typing? private readonly _createClass?: {new (): PropTypes}

  // Constructor
  constructor() {
    super();
    if (this._constructor.config.mirror) {
      this._initPromise("mirror");
    }
    if (this.config.props) {
      Object.keys(this.config.props).forEach((propName) => {
        const propConfig = this._constructor._getPropConfig(propName);
        Object.defineProperty(this, propName, {
          get: () => this.getProp(propName, propConfig),
          set: (val) => {
            this.setProp(propName, val, propConfig);
          },
          // TODO should end-users be able to override getters/setters?
          configurable: true,
        });
        if (!isNullish(propConfig.defaultValue)) {
          // set default value but do not trigger prop callbacks
          this.setProp(propName, propConfig.defaultValue, {
            ...propConfig,
            notify: false,
          });
        }
        if (propConfig.type === "element") {
          this._initPromise("element_" + propName);
        }
      });
    }
    this.onceConstructed?.();
  }

  /* Static */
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
      customElements.define(
        tag ?? this.config.tag,
        this as CustomElementConstructor,
        options
      );
    }
  }
  static get observedAttributes() {
    return Object.keys(this.config.props ?? {})
      .filter((t) => {
        const propConfig = this._getPropConfig(t);
        return (
          isPrimitive(propConfig.type) && propConfig.notify && propConfig.attr
        );
      })
      .map((p) => camelToDash(p));
  }
  static _getPropsConfig(): PropConfig[] {
    return Object.keys(this.config.props ?? {})
      .map((p) => (this._getPropConfig(p)))
  }
  static _getPropConfig(name: string): PropConfig {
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
  }

  /* Instance property getter/setters */
  set data(value: Obj | undefined) {
    if (value) {
      this._data = value;
      const props = objToAttrs(value, { prefix: "data-" });
      Object.entries(props).forEach(([key, val]) => this.setAttr(key, val));
    }
  }
  get data(): Obj | undefined {
    return this._data;
  }

  /* Native lifecycle callbacks */
  connectedCallback() {
    if (this._hasBeenConnected) {
      this._reconnectListeners();
    } else {
      if (typeof this._constructor.config.mirror?.tag === "string") {
        // TODO constrain this node finding so that it grabs element only by tag name,
        // not full selector. This API should be used strictly for super-ing child elements.
        const mirror = this.root.querySelector(
          this._constructor.config.mirror.tag
        );
        if (mirror) {
          // @ts-ignore
          this.mirror = mirror;
        }
      }
      if (
        typeof this.listeners === "object" &&
        !this._constructor._getPropConfig("listeners").type
      ) {
        // TODO remove `listeners` feature
        Object.keys(this.listeners).forEach((type) =>
          CommonElement.addListener.apply(this, [
            type,
            this.listeners?.[type] as any,
          ])
        );
      }
    }
    this.onceConnected?.();
    this._isConnected = true;
    this._hasBeenConnected = true;
    if (this._customEventQueue.length > 0) {
      this._customEventQueue.forEach((e) => this.dispatchEvent(e));
      this._customEventQueue = [];
    }
  }
  adoptedCallback() {
    this.onceAdopted?.();
  }
  disconnectedCallback() {
    this.onceDisconnected?.();
    this._disconnectListeners();
    this._isConnected = false;
  }
  attributeChangedCallback(name: string, oldVal: string, newVal: string) {
    const propType = this._constructor._getPropConfig(dashToCamel(name)).type;
    const parsedOldVal = attrToProp(oldVal, propType);
    const parsedNewVal = attrToProp(newVal, propType);
    const propName = dashToCamel(name);
    if (parsedOldVal !== parsedNewVal) {
      this._mirrorProp(propName);
      this.oncePropChanged?.(propName, parsedOldVal, parsedNewVal);
    }
  }

  /* Exposed methods */
  getAttrs() {
    const propsConfig: PropConfig[] = this._constructor._getPropsConfig();
    return propsConfig.filter((p) => p.attr).map((p) => {
      const attrName = camelToDash(p.prop);
      return this.hasAttribute(attrName) ? {
        [attrName]: this.getAttribute(attrName),
      } : {};
    }).reduce((acc, val) => ({ ...acc, ...val }), {});
  }
  setAttr(
    name: string,
    _value: string | null | undefined | unknown,
    type = this._constructor._getPropConfig(dashToCamel(name)).type
  ) {
    setAttrFromProp(this, name, _value, type);
  }
  getProp(
    name: string,
    propConfig: PropConfig = this._constructor._getPropConfig(name)
  ) {
    if (propConfig.attr) {
      const attrName = camelToDash(name);
      const attr = this.getAttribute(attrName);
      return attrToProp(attr, propConfig.type);
    } else {
      return this._props[name];
    }
  }
  setProp(
    name: string,
    value: unknown,
    propConfig = this._constructor._getPropConfig(name)
  ) {
    const attrName = camelToDash(name);
    const oldVal = this.getProp(name, propConfig);
    if (value !== oldVal) {
      if (propConfig.attr) {
        this.setAttr(attrName, value, propConfig.type);
      } else {
        const oldVal =
          this._props[name] === undefined ? null : this._props[name];
        if (oldVal !== value) {
          if (propConfig.type === "element") {
            if (value !== null) {
              this._resolvePromise("element_" + name, value);
              this._props[name] = value;
            } else {
              // if removing reference to element, delete promise and re-init
              delete this._promises["element_" + name];
              this._initPromise("element_" + name);
              this._props[name] = value;
            }
          } else {
            this._props[name] = value;
          }
          if (propConfig.notify) {
            this._mirrorProp(name);
            this.oncePropChanged?.(name, oldVal, value);
          }
        }
      }
    }
  }

  /* Internal methods */
  _reconnectListeners() {
    // Reconnect listeners in scenario where element is disconnected and reconnected
    // Also reconnects listeners for linked, built-in elements
    CommonElement.internal_reconnectEventListeners.apply(this, []);
    // @ts-ignore
    [...Object.values(this._props), this.mirror]
      .filter(isBuiltInElement)
      .forEach((el) => {
        CommonElement.internal_reconnectEventListeners.apply(el, []);
      });
  }
  _disconnectListeners() {
    // Disconnect all listeners to prevent memory leaks
    // Also disconnects listeners for linked, built-in elements
    CommonElement.internal_disconnectEventListeners.apply(this, []);
    // @ts-ignore
    [...Object.values(this._props), this.mirror]
      .filter(isBuiltInElement)
      .forEach((el) => {
        CommonElement.internal_disconnectEventListeners.apply(el, []);
      });
  }
  _initPromise(name: string) {
    if (!this._promises[name]) {
      const promise = new Promise((resolve, reject) => {
        this._promises[name] = {
          resolve,
          reject,
        };
      });
      this._promises[name].promise = promise;
    }
  }
  _resolvePromise(name: string, value: unknown) {
    this._promises[name].resolve(value);
  }
  _rejectPromise(name: string, reason: unknown) {
    // so far, this method is not used
    this._promises[name].reject(reason);
  }
  _mirrorProp(name: string) {
    if (
      // mirror is defined by subclass
      // @ts-ignore
      this.mirror &&
      this._constructor.config.mirror?.props.includes(name) &&
      // @ts-ignore
      this[name] !== null
    ) {
      // @ts-ignore
      if (this.mirror) {
        // @ts-ignore
        this.mirror[name] = this[name];
      } else {
        this._promises.mirror.promise?.then(() => {
          // @ts-ignore
          this.mirror[name] = this[name];
        });
      }
    }
  }
  _mirrorProps() {
    // TODO this logic should technically be put behind a promise like above,
    // but it may not be functionally necessary since `_mirrorProps` is guaranteed
    // to be called after mirror is set
    // @ts-ignore
    if (this.mirror && this._constructor.config.mirror?.props) {
      Object.assign(
        // @ts-ignore
        this.mirror,
        ...this._constructor.config.mirror?.props.map((p) =>
          // @ts-ignore
          this[p as keyof Config["props"]] !== null
            ? {
                // @ts-ignore
                [p]: this[p as keyof Config["props"]],
              }
            : {}
        )
      );
    }
  }
}
