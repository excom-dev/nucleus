import type NucleusInternalType from "./nucleus-internal";

export default class NucleusElement extends HTMLElement {
  static observedAttributes: string[] = [];
  static NucleusInternal: typeof NucleusInternalType;
  _n_: NucleusInternalType;
  isMounted: boolean;
  didOnConnected: boolean;
  didOnAdopted: boolean;
  didOnDisconnected: boolean;
  renderRoot?: HTMLElement;

  constructor() {
    super();
    const NucleusInternal = (
      this.constructor as unknown as typeof NucleusElement
    ).NucleusInternal;
    this._n_ = new NucleusInternal(this);
    this._n_.constructedCallback();
  }

  /* Native lifecycle callbacks */
  connectedCallback() {
    this._n_.connectedCallback();
  }
  adoptedCallback() {
    this._n_.adoptedCallback();
  }
  disconnectedCallback() {
    this._n_.disconnectedCallback();
  }
  attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null) {
    this._n_.attributeChangedCallback(name, oldValue, newValue);
  }
}
