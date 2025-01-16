import { dashToCamel } from "../common";
import { attrToProp, isNullish } from "./nucleus-utils";
import type NucleusInternalType from "./nucleus-internal";

export default class NucleusElement extends HTMLElement {
  static observedAttributes: string[] = [];
  static NucleusInternal: typeof NucleusInternalType;
  _n_: NucleusInternalType;
  // developer accessible properties
  root: ShadowRoot | NucleusElement;
  // TODO in constructor for typing? private readonly _createClass?: {new (): PropTypes}

  // Constructor
  constructor() {
    super();
    const NucleusInternal = (this.constructor as unknown as typeof NucleusElement)
      .NucleusInternal;
    this._n_ = new NucleusInternal(this);
    if (this._n_.subClass.config.mirror) {
      this._n_.initPromise("mirror");
      // mirror is defined this way, as opposed to being defined as getter/setter methods,
      // to avoid typechecking, so type can be overridden by `Nucleus()`
      Object.defineProperty(this, "mirror", {
        get: () => this._n_.mirror,
        set: (val) => {
          this._n_.mirror = val;
          if (val) {
            this._n_.mirrorProps();
            this._n_.resolvePromise("mirror", val);
          } else {
            delete this._n_.promises.mirror;
            this._n_.initPromise("mirror");
          }
        },
        // TODO should end-users be able to override getters/setters?
        configurable: true,
      });
    }
    this.root = this._n_.subClass.config.shadow
      ? this.attachShadow({
          mode: this._n_.subClass.config.shadow,
        })
      : this;
    if (this._n_.subClass.config.props) {
      Object.keys(this._n_.subClass.config.props).forEach((propName) => {
        const propConfig = this._n_.subClass.getPropConfig(propName);
        // props must be set this way, since there is no way to dynamically
        // type or set/get the properties of a class. The typing is therefore
        // being done by `Nucleus()`, and setting/getting here.
        Object.defineProperty(this, propName, {
          get: () => this._n_.getProp(propName, propConfig),
          set: (val) => {
            this._n_.setProp(propName, val, propConfig);
          },
          // TODO should end-users be able to override getters/setters?
          configurable: true,
        });
        if (!isNullish(propConfig.defaultValue)) {
          // set default value but do not trigger prop callbacks
          this._n_.setProp(propName, propConfig.defaultValue, {
            ...propConfig,
            notify: false,
          });
        }
        if (propConfig.type === "element") {
          this._n_.initPromise("element_" + propName);
        }
      });
    }
    this._n_.onceConstructed?.();
  }

  // TODO: Needs reconsideration as API. Needs better use cases to drive design.
  // set data(value: Obj | undefined) {
  //   if (value) {
  //     const props = objToAttrs(value, { prefix: "data-" });
  //     Object.entries(props).forEach(([key, val]) => this._n_.setAttr(key, val));
  //   } else {
  //     const props = objToAttrs(this._n_.data, { prefix: "data-" });
  //     Object.entries(props).forEach(([key]) =>
  //       this._n_.setAttr(key, null)
  //     );
  //   }
  //   this._n_.data = value;
  // }
  // get data(): Obj | undefined {
  //   return this._n_.data;
  // }

  /* Native lifecycle callbacks */
  connectedCallback() {
    if (this._n_.hasBeenConnected) {
      this._n_.reconnectListeners();
    } else {
      if (typeof this._n_.subClass.config.mirror?.tag === "string") {
        // TODO constrain this node finding so that it grabs element only by tag name,
        // not full selector. This API should be used strictly for super-ing child elements.
        const mirror = this.root.querySelector(
          this._n_.subClass.config.mirror.tag
        );
        if (mirror) {
          // @ts-ignore
          this.mirror = mirror;
        }
      }
    }
    this._n_.onceConnected?.();
    this._n_.isConnected = true;
    this._n_.hasBeenConnected = true;
    if (this._n_.customEventQueue.length > 0) {
      this._n_.customEventQueue.forEach((e) => this.dispatchEvent(e));
      this._n_.customEventQueue = [];
    }
  }
  adoptedCallback() {
    this._n_.onceAdopted?.();
  }
  disconnectedCallback() {
    this._n_.onceDisconnected?.();
    this._n_.disconnectListeners();
    this._n_.isConnected = false;
  }
  attributeChangedCallback(name: string, oldVal: string, newVal: string) {
    const propConfig = this._n_.subClass.getPropConfig(dashToCamel(name));
    const propType = propConfig.type;
    const parsedOldVal = attrToProp(oldVal, propType);
    const parsedNewVal = attrToProp(newVal, propType);
    const propName = dashToCamel(name);
    if (parsedOldVal !== parsedNewVal) {
      this._n_.mirrorProp(propName);
      this._n_.oncePropChanged?.(propName, parsedOldVal, parsedNewVal, propConfig);
    }
  }
}
