import type { NucleusInternal as TNucleusInternal } from "./nucleus-internal";

export class NucleusElement extends HTMLElement {
  static observedAttributes: string[] = [];
  static NucleusInternal: typeof TNucleusInternal;
  _n_: TNucleusInternal;
  isMounted: boolean;
  isAdopted: boolean;
  wasMounted: boolean;
  isMoving: boolean;
  renderRoot?: HTMLElement;

  constructor() {
    super();
    const NucleusInternal = (
      this.constructor as unknown as typeof NucleusElement
    ).NucleusInternal;
    this._n_ = new NucleusInternal(this);
  }

  /* Native lifecycle callbacks */
  connectedCallback() {
    this._n_.connectedCallback();
  }
  connectedMoveCallback() {
    this._n_.connectedMoveCallback();
  }
  adoptedCallback() {
    this._n_.adoptedCallback();
  }
  disconnectedCallback() {
    this._n_.disconnectedCallback();
  }
  attributeChangedCallback(
    name: string,
    oldValue: string | null,
    newValue: string | null
  ) {
    this._n_.attributeChangedCallback(name, oldValue, newValue);
  }
}
