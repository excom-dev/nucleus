import { camelToDash, createElement, isNullish } from "../common";
import { CommonElement } from "./common-element";
import { Nucleus } from "./nucleus";
import type NucleusElementType from "./nucleus-element";
import { NucleusError } from "./nucleus-error";
import type {
  Config,
  BuiltConfig,
  EventListenerArgs,
  Obj,
  PromiseMap,
  PropChangedData,
  PropConfig,
} from "./nucleus-types";
import {
  attrToProp,
  buildConfig,
  cloneCbStruct,
  effector,
  getLifecycleHandlers,
  invokeLifecycleHandlers,
  isBuiltInElement,
  isChildPartialState,
  pushPropCallback,
  removePropCallback,
  setAttrFromProp,
  splicePropCallback,
} from "./nucleus-utils";

export default class NucleusInternal {
  static config: BuiltConfig;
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
  static onBroadcastCallbacks: any;
  static onEventCallbacks: any;
  static onEventDefaultCallbacks: any;

  static NucleusElement: typeof NucleusElementType;

  element: NucleusElementType;
  subClass: typeof NucleusInternal;

  customEventQueue: CustomEvent[] = [];
  eventListeners: EventListenerArgs[] = [];
  disconnectedEventListeners: EventListenerArgs[] = [];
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
    Object.entries(this.subClass.onBroadcastCallbacks).forEach(
      ([channelName, handlers]) => {
        // @ts-ignore
        handlers.forEach((fn) => {
          CommonElement.addBroadcastListener.apply(this.element, [
            channelName,
            effector(this.element, fn as any, {
              captureSrc: true,
              elArg: true,
            }),
          ]);
        });
      }
    );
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
              processAfterSyncHandlers: true,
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
  oncePropChanged(
    name: string,
    oldValue: unknown,
    newValue: unknown,
    propConfig: PropConfig
  ) {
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
  static define(
    tag: string = this.config.tag,
    options: ElementDefinitionOptions | undefined = this.config.definitionOpts
  ) {
    if (!customElements.get(tag)) {
      // now that all prop callbacks are registered, mutate prop configs by setting notify
      this.setPropNotifyConfigs();
      this.NucleusElement.observedAttributes = this.getObservedAttrs();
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
      onBroadcastCallbacks: cloneCbStruct(this.onBroadcastCallbacks),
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
  static onBroadcast(names, fn) {
    pushPropCallback(this.onBroadcastCallbacks, names, fn);
    return this;
  }
  static offBroadcast(names, fn) {
    removePropCallback(this.onBroadcastCallbacks, names, fn);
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
    return Object.values(this.config.props);
  }
  static getPropConfig({ attr, prop }: { attr?: string; prop?: string }) {
    return Object.values(this.config.props).find((c) =>
      attr ? c.attr === attr : c.prop === prop
    );
  }
  private static setPropNotifyConfigs() {
    const allLifecycleProps = [
      ...Object.keys(this.onPropSetCallbacks),
      ...Object.keys(this.onPropUnsetCallbacks),
      ...Object.keys(this.onPropChangedCallbacks),
    ];
    Object.values(this.config.props ?? {}).forEach((propConfig) => {
      // do not observe attr if no prop callbacks are registered for it
      propConfig.notify = allLifecycleProps.includes(propConfig.prop);
    });
  }
  private static getObservedAttrs() {
    return Object.values(this.config.props ?? {})
      .filter((propConfig) => {
        return propConfig.notify && propConfig.attr;
      })
      .map((propConfig) => propConfig.attr as string)
      .concat((this.config.mirror?.props ?? []).map((p) => camelToDash(p)));
  }
  getAttrs() {
    const propsConfig: PropConfig[] = this.subClass.getPropsConfig();
    return propsConfig
      .filter((p) => p.attr)
      .map((p) => {
        const attrName = p.attr as string;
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
    type = this.subClass.getPropConfig({ attr: name }).type
  ) {
    setAttrFromProp(this.element, name, value, type);
  }
  defineProps() {
    if (this.subClass.config.props) {
      Object.keys(this.subClass.config.props).forEach((propName) => {
        const propConfig = this.subClass.config.props[propName];
        // props must be set this way, since there is no way to dynamically
        // type or set/get the properties of a class. The typing is therefore
        // being done by `Nucleus()`, and setting/getting here.
        Object.defineProperty(this.element, propName, {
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
          this.initPromise("element_" + propName);
        }
      });
    }
  }
  getProp(
    name: string,
    propConfig: PropConfig = this.subClass.getPropConfig({ prop: name })
  ) {
    // this is a half-perf optimization
    // if the attr is in observedAttributes, we store
    // it in props object (in attributeChangedCallback)
    // and can therefore pull the value directly from there
    // If it's not, we parse it from the attribute
    // TODO determine if it's faster to have all attrs notify
    // and read them all from props
    if (this.props.hasOwnProperty(name) || !propConfig.attr) {
      return this.props[name];
    } else {
      const attrName = propConfig.attr as string;
      const attr = this.element.getAttribute(attrName);
      return attrToProp(attr, propConfig.type);
    }
  }
  setProp(
    name: string,
    value: unknown,
    propConfig = this.subClass.getPropConfig({ prop: name })
  ) {
    const attrName = propConfig.attr;
    const oldVal = this.getProp(name, propConfig);
    if (value !== oldVal) {
      if (attrName) {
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
    this.config = buildConfig(config);
    this.onConnectedCallbacks = [];
    this.onConstructedCallbacks = [];
    this.onAdoptedCallbacks = [];
    this.onPropSetCallbacks = {};
    this.onPropUnsetCallbacks = {};
    this.onPropChangedCallbacks = {};
    this.onDisconnectedCallbacks = [];
    this.onBroadcastCallbacks = {};
    this.onEventCallbacks = {};
    this.onEventDefaultCallbacks = {};
    // setup element and associate
    NucleusElement.NucleusInternal = this;
    this.NucleusElement = NucleusElement;
  }
  private triggerOnPropChangeds(
    changeData: PropChangedData,
    propConfig: PropConfig
  ) {
    const propName = changeData.name;
    invokeLifecycleHandlers({
      element: this.element,
      handlers: getLifecycleHandlers(
        this.subClass.onPropChangedCallbacks,
        changeData.name
      ),
      args: [this.element, changeData],
      validator: (mutation) => {
        if (
          propName in mutation &&
          !isChildPartialState(mutation[propName], propConfig)
        ) {
          throw new NucleusError(
            `Cannot change prop ${propName} in its own onPropChanged handler.`
          );
        }
        return true;
      },
    });
  }
  private triggerOnPropSets(
    changeData: PropChangedData,
    propConfig: PropConfig
  ) {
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
          if (
            mutation[propName] &&
            !isChildPartialState(mutation[propName], propConfig)
          ) {
            throw new NucleusError(
              `Cannot set prop ${propName} in its own onPropSet handler.`
            );
          }
          return true;
        },
      });
    }
  }
  private triggerOnPropUnsets(
    changeData: PropChangedData,
    propConfig: PropConfig
  ) {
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
          if (
            propName in mutation &&
            !mutation[propName] &&
            !isChildPartialState(mutation[propName], propConfig)
          ) {
            throw new NucleusError(
              `Cannot unset prop ${propName} in its own onPropUnset handler.`
            );
          }
          return true;
        },
      });
    }
  }

  flushEventQueue() {
    if (this.customEventQueue.length > 0) {
      this.customEventQueue.forEach((e) => this.element.dispatchEvent(e));
      this.customEventQueue = [];
    }
  }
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

  private getChild(tagName: string) {
    const root = this.element.shadowRoot || this.element;
    return (
      [...root.children].find((c) => c?.localName === tagName) ||
      root.querySelector(tagName)
    );
  }
  defineMirror() {
    const mirrorConfig = this.subClass.config?.mirror;
    if (mirrorConfig) {
      this.initPromise("mirror");
      Object.defineProperty(this.element, "mirror", {
        get: () => {
          if (this.mirror) {
            return this.mirror;
          } else {
            const selectedMirror = this.getChild(mirrorConfig.tag);
            if (selectedMirror) {
              this.mirror = selectedMirror;
            }
            return selectedMirror || null;
          }
        },
        set: (val) => {
          if (val) {
            if (!(val instanceof Element)) {
              throw new NucleusError(
                `Cannot set mirror to ${val} - must be an element or nullish.`
              );
            }
            if (val !== this.mirror) {
              const root = this.element.shadowRoot || this.element;
              if (this.mirror) {
                this.mirror.replaceWith(val);
              } else if (!root.contains(val)) {
                root.prepend(val);
              }
              this.mirror = val;
              if (mirrorConfig.props?.length) {
                this.mirrorProps();
              }
              this.resolvePromise("mirror", val);
            }
          } else {
            if (this.mirror) {
              this.mirror.remove();
              this.mirror = null;
            }
            this.initPromise("mirror");
          }
        },
        configurable: true,
      });
    }
  }
  setDefaultMirror() {
    const mirrorConfig = this.subClass.config?.mirror;
    if (mirrorConfig) {
      const root = mirrorConfig.shadow
        ? this.element.attachShadow({
            mode: mirrorConfig.shadow,
          })
        : this.element;
      let defaultMirrorElement;
      if (mirrorConfig.create) {
        defaultMirrorElement = createElement(
          mirrorConfig.tag,
          mirrorConfig.shadow
            ? {
                style: "display: contents;",
              }
            : {}
        );
        root.append(
          ...[
            defaultMirrorElement,
            mirrorConfig.defaultSlots &&
              createElement("slot", {
                name: "nucleus-adopt",
                onslotchange: (e) => {
                  const slot = e.target as HTMLSlotElement;
                  const shadowDom = slot.getRootNode() as ShadowRoot;
                  const templateElements = slot.assignedElements();
                  while (slot.nextElementSibling) {
                    slot.nextElementSibling.remove();
                  }
                  templateElements.forEach((templateElement) => {
                    if (templateElement instanceof HTMLTemplateElement) {
                      const content = templateElement.content.cloneNode(true);
                      shadowDom.append(content);
                    }
                  });
                },
              }),
          ].filter(Boolean)
        );
      } else {
        defaultMirrorElement = this.getChild(mirrorConfig.tag);
      }
      if (defaultMirrorElement) {
        // @ts-ignore
        this.element.mirror = defaultMirrorElement;
      }
    }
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
    if (this.element.mirror && this.subClass.config.mirror?.props?.length > 0) {
      Object.assign(
        // @ts-ignore
        this.element.mirror,
        ...this.subClass.config.mirror?.props.map((p) =>
          this.element[p as keyof BuiltConfig["props"]] !== null
            ? {
                [p]: this.element[p as keyof BuiltConfig["props"]],
              }
            : {}
        )
      );
    }
  }
}
