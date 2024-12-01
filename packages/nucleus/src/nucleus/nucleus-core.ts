import {
  camelToDash,
  dashToCamel,
  isPrimitive
} from "../common";
import NInternal from "./n-internal";
import type {
  Config,
  ConstructorNInternal
} from "./nucleus-types";
import {
  attrToProp,
  isNullish
} from "./nucleus-core-utils";

export class NucleusCore extends HTMLElement {
  // TODO `implements` not doing anything, noop methods below get around TS's implements bs
  onceConstructed() {}
  onceConnected() {}
  onceAdopted() {}
  onceDisconnected() {}
  oncePropChanged(_: string, __: any, ___: any) {}

  // TODO below type only for type compatibility with NucleusCore
  // subclass-defined properties

  // private properties used by NucleusCore
  // below is workaround to make TS happy
  _constructor: typeof NucleusCore = this.constructor as typeof NucleusCore;
  _n_: NInternal;

  // developer accessible properties
  static config: Config;
  static _n_: ConstructorNInternal;
  config: Config = this._constructor.config;
  root: ShadowRoot | NucleusCore = this.config.shadow
    ? this.attachShadow({ mode: this.config.shadow })
    : this;
  // TODO in constructor for typing? private readonly _createClass?: {new (): PropTypes}

  // Constructor
  constructor() {
    super();
    this._n_ = new NInternal(this)
    if (this._constructor.config.mirror) {
      this._n_.initPromise("mirror");
    }
    if (this.config.props) {
      Object.keys(this.config.props).forEach((propName) => {
        const propConfig = this._constructor._n_.getPropConfig(propName);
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
    this.onceConstructed?.();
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
        const propConfig = this._n_.getPropConfig(t);
        return (
          isPrimitive(propConfig.type) && propConfig.notify && propConfig.attr
        );
      })
      .map((p) => camelToDash(p));
  }

  /* Native lifecycle callbacks */
  connectedCallback() {
    if (this._n_.hasBeenConnected) {
      this._n_.reconnectListeners();
    } else {
      if (typeof this._constructor.config.mirror?.tag === "string") {
        // TODO constrain this node finding so that it grabs element only by tag name,
        // not full selector. This API should be used strictly for super-ing child elements.
        const mirror = this.root.querySelector(
          this._constructor.config.mirror.tag
        );
        if (mirror) {
          this.mirror = mirror;
        }
      }
    }
    this.onceConnected?.();
    this._n_.isConnected = true;
    this._n_.hasBeenConnected = true;
    if (this._n_.customEventQueue.length > 0) {
      this._n_.customEventQueue.forEach((e) => this.dispatchEvent(e));
      this._n_.customEventQueue = [];
    }
  }
  adoptedCallback() {
    this.onceAdopted?.();
  }
  disconnectedCallback() {
    this.onceDisconnected?.();
    this._n_.disconnectListeners();
    this._n_.isConnected = false;
  }
  attributeChangedCallback(name: string, oldVal: string, newVal: string) {
    const propType = this._constructor._n_.getPropConfig(dashToCamel(name)).type;
    const parsedOldVal = attrToProp(oldVal, propType);
    const parsedNewVal = attrToProp(newVal, propType);
    const propName = dashToCamel(name);
    if (parsedOldVal !== parsedNewVal) {
      this._n_.mirrorProp(propName);
      this.oncePropChanged?.(propName, parsedOldVal, parsedNewVal);
    }
  }

}
