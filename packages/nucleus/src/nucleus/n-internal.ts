import { camelToDash, dashToCamel } from "../common";
import { CommonElement } from "./common-element";
import type {
  Config,
  PropConfig,
  PromiseMap,
  EventListenerArgs,
  Obj,
} from "./nucleus-types";
import { attrToProp, isBuiltInElement, setAttrFromProp } from "./nucleus-core-utils";
import type { Nucleus } from "./nucleus";

type NucleusStatic = ReturnType<typeof Nucleus<any>>;
type NucleusInstance = InstanceType<NucleusStatic>;

export default class NInternal {
  customEventQueue: CustomEvent[] = [];
  eventListeners: EventListenerArgs[] = [];
  disconnectedEventListeners: EventListenerArgs[] = [];
  hasBeenConnected: boolean = false;
  isConnected: boolean = false;
  props: Obj = {};
  data?: Obj;
  promises: PromiseMap = {};
  mirror?: HTMLElement;
  _constructor: NucleusStatic;
  element: NucleusInstance;
  constructor(element: NucleusInstance) {
    this.element = element;
    this._constructor = element.constructor as NucleusStatic;
  }
  /* Exposed methods */
  getAttrs() {
    const propsConfig: PropConfig[] = this._constructor._n_.getPropsConfig();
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
    _value: string | null | undefined | unknown,
    type = this._constructor._n_.getPropConfig(dashToCamel(name)).type
  ) {
    setAttrFromProp(this.element, name, _value, type);
  }
  getProp(
    name: string,
    propConfig: PropConfig = this._constructor._n_.getPropConfig(name)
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
    propConfig = this._constructor._n_.getPropConfig(name)
  ) {
    const attrName = camelToDash(name);
    const oldVal = this.getProp(name, propConfig);
    if (value !== oldVal) {
      if (propConfig.attr) {
        this.setAttr(attrName, value, propConfig.type);
      } else {
        const oldVal =
          this.props[name] === undefined ? null : this.props[name];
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
          } else {
            this.props[name] = value;
          }
          if (propConfig.notify) {
            this.mirrorProp(name);
            this.element.oncePropChanged?.(name, oldVal, value);
          }
        }
      }
    }
  }

  /* Internal methods */
  reconnectListeners() {
    // Reconnect listeners in scenario where element is disconnected and reconnected
    // Also reconnects listeners for linked, built-in elements
    CommonElement.internal_reconnectEventListeners.apply(this.element, []);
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
  rejectPromise(name: string, reason: unknown) {
    // so far, this method is not used
    this.promises[name].reject(reason);
  }
  mirrorProp(name: string) {
    if (
      // mirror is defined by subclass
      this.element.mirror &&
      this._constructor.config.mirror?.props.includes(name) &&
      this.element[name] !== null
    ) {
      if (this.element.mirror) {
        this.element.mirror[name] = this.element[name];
      } else {
        this.promises.mirror.promise?.then(() => {
          this.element.mirror[name] = this.element[name];
        });
      }
    }
  }
  mirrorProps() {
    // TODO this logic should technically be put behind a promise like above,
    // but it may not be functionally necessary since `mirrorProps` is guaranteed
    // to be called after mirror is set
    if (this.element.mirror && this._constructor.config.mirror?.props) {
      Object.assign(
        this.element.mirror,
        ...this._constructor.config.mirror?.props.map((p) =>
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
