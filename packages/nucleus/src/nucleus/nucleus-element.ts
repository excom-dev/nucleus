import { dashToCamel } from "../common";
import { attrToProp } from "./nucleus-utils";
import type NucleusInternalType from "./nucleus-internal";

export default class NucleusElement extends HTMLElement {
  static observedAttributes: string[] = [];
  static NucleusInternal: typeof NucleusInternalType;
  _n_: NucleusInternalType;
  isConnected: boolean;
  hasBeenConnected: boolean;
  // Constructor
  constructor() {
    super();
    const NucleusInternal = (
      this.constructor as unknown as typeof NucleusElement
    ).NucleusInternal;
    this._n_ = new NucleusInternal(this);
    this._n_.defineMirror();
    this._n_.defineProps();
    this._n_.onceConstructed();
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
    if (this.hasBeenConnected) {
      this._n_.reconnectListeners();
    } else {
      this._n_.setDefaultMirror();
    }
    this._n_.onceConnected();
    this.isConnected = true;
    this.hasBeenConnected = true;
    if (this._n_.customEventQueue.length > 0) {
      this._n_.customEventQueue.forEach((e) => this.dispatchEvent(e));
      this._n_.customEventQueue = [];
    }
  }
  adoptedCallback() {
    this._n_.onceAdopted();
  }
  disconnectedCallback() {
    this._n_.onceDisconnected();
    this._n_.disconnectListeners();
    this.isConnected = false;
  }
  attributeChangedCallback(name: string, oldVal: string, newVal: string) {
    const propConfig = this._n_.subClass.getPropConfig(dashToCamel(name));
    const propType = propConfig.type;
    const parsedOldVal = attrToProp(oldVal, propType);
    const parsedNewVal = attrToProp(newVal, propType);
    const propName = dashToCamel(name);
    if (parsedOldVal !== parsedNewVal) {
      this._n_.mirrorProp(propName);
      this._n_.oncePropChanged(
        propName,
        parsedOldVal,
        parsedNewVal,
        propConfig
      );
    }
  }
}
