import {
  camelToDash,
  createElement,
  isNullish,
  wrapPromiseAsCancellable,
} from "../common";
import { QueueManager } from "../common/queue-manager";
import CommonElement from "./common-element";
import { Nucleus } from "./nucleus";
import type NucleusElementType from "./nucleus-element";
import { NucleusError } from "./nucleus-error";
import type {
  AnyFunction,
  BuiltConfig,
  BuiltPropConfig,
  Config,
  EventListenerArgs,
  KeyedLifecyleCallbacks,
  LifecyleCallbacks,
  Obj,
  PropChangedData,
} from "./types";
import {
  attrToProp,
  buildConfig,
  cloneCbStruct,
  effector,
  getLifecycleHandlers,
  isBuiltInElement,
  isChildPartialState,
  propIsTruthy,
  setAttrFromProp,
  warnDataAndAriaAttrs,
  warnNonDashedAttrs,
} from "./utils";

export default class NucleusInternal {
  static config: BuiltConfig;
  static onConnectedCallbacks: LifecyleCallbacks;
  static onConstructedCallbacks: LifecyleCallbacks;
  static onAdoptedCallbacks: LifecyleCallbacks;
  static onDisconnectedCallbacks: LifecyleCallbacks;
  static onPropSetCallbacks: KeyedLifecyleCallbacks;
  static onPropUnsetCallbacks: KeyedLifecyleCallbacks;
  static onPropChangedCallbacks: KeyedLifecyleCallbacks;
  static onPromiseResolvedCallbacks: KeyedLifecyleCallbacks;
  static onPromiseRejectedCallbacks: KeyedLifecyleCallbacks;
  static onBroadcastCallbacks: KeyedLifecyleCallbacks;
  static onEventCallbacks: KeyedLifecyleCallbacks;
  static onEventDefaultCallbacks: KeyedLifecyleCallbacks;

  static NucleusElement: typeof NucleusElementType;

  element: NucleusElementType;
  subClass: typeof NucleusInternal;

  eventListeners: EventListenerArgs[] = [];
  disconnectedEventListeners: EventListenerArgs[] = [];
  broadcastListeners: EventListenerArgs[] = [];
  disconnectedBroadcastListeners: EventListenerArgs[] = [];
  props: Obj = {};
  queueManager = new QueueManager();
  debug: { state: { trace: string; state: Obj }[] } = { state: [] };

  constructor(element: NucleusElementType) {
    this.element = element;
    this.subClass = this.constructor as unknown as typeof NucleusInternal;
  }

  // Lifecycle methods
  onceConstructed() {
    this.defineProps();
    // TODO: there doesn't seem to be a legitimate use case to return
    // a promise from the .onConstructed() handlers. If one is returned,
    // but subsequent handlers depend on effectors they will not be
    // getting synchronously, the element will break. It's too heavy-handed
    // at runtime to check for promise returned from handlers here, so
    // better just to type-check it.
    this.subClass.onConstructedCallbacks.forEach((handler) => {
      handler.call(this.element);
    });
    if (this.element.isConnected) {
      /* 
        There are two Scenarios of construction/connection:
         1. Element is constructed and connected in the same tick (via HTML parser or .innerHTML=)
            This condition will be met.
         2. Element is constructed with createElement(), then immediately synchronously connected
            This condition will not be met.
         In the Scenario 1, we can resolve the isConnected queue immediately (e.g. this block).
         In the Scenario 2, we need to wait for the connectedCallback below to resolve it.
         It <em>CAN</em> be done only in connectedCallback, but since the resolution of this queue
         will result in many elements setting attributes on themselves, there would be a performance
         hit with attribute mutation observers (like Quark) in Scenario 2...
         MOs will only be triggered in Scenario 2 if this queue is only resolved in connectedCallback.
         MOs will not be triggered at all in Scenario 1, regardless of where this is resolved synchronously.
      */
      this.connectedCallback();
    }
  }

  connectedCallback() {
    this.queueManager
      .getQueue("connectedCallback")
      .onPending(() => {
        // If reconnecting
        if (this.element.didOnConnected) {
          this.reconnectListeners();
        } else {
          this.setConfiguredRenderRoot();
          Object.entries(this.subClass.onBroadcastCallbacks).forEach(
            ([channelName, handlers]) => {
              handlers.forEach((handler) => {
                CommonElement.addBroadcastListener.apply(this.element, [
                  channelName,
                  handler.bind(this.element),
                ]);
              });
            }
          );
          Object.entries(this.subClass.onEventCallbacks).forEach(
            ([eventName, handlers]) => {
              handlers.forEach((handler) => {
                CommonElement.addListener.apply(this.element, [
                  eventName,
                  handler.bind(this.element),
                ]);
              });
            }
          );
          Object.entries(this.subClass.onEventDefaultCallbacks).forEach(
            ([eventName, handlers]) => {
              handlers.forEach((handler) => {
                CommonElement.addListener.apply(this.element, [
                  eventName,
                  handler.bind(this.element),
                ]);
              });
            }
          );
        }
        this.subClass.onConnectedCallbacks.forEach((handler) =>
          handler.call(this.element)
        );
        this.element.didOnConnected = true;
        // Be aware that this queue is not in lockstep with didOnConnected, since
        // didOnConnected will stay true even if the element is disconnected
        // By contrast, this queue will be reset in disconnectedCallback.
      })
      .resolve(true);
  }
  adoptedCallback() {
    this.subClass.onAdoptedCallbacks.forEach((handler) =>
      handler.call(this.element)
    );
    this.element.didOnAdopted = true;
  }
  attributeChangedCallback(
    name: string,
    oldValue: string | null,
    newValue: string | null
  ) {
    const propConfig = this.subClass.getPropConfig({ attr: name });
    if (propConfig) {
      const propType = propConfig.type;
      const parsedOldVal = attrToProp(oldValue, propType);
      const parsedNewVal = attrToProp(newValue, propType);
      const propName = propConfig.prop;
      if (parsedOldVal !== parsedNewVal) {
        this.props[propName] = parsedNewVal;
        this.triggerPropCbs(propName, parsedOldVal, parsedNewVal, propConfig);
      }
    }
  }
  disconnectedCallback() {
    this.subClass.onDisconnectedCallbacks.forEach((handler) =>
      handler.call(this.element)
    );
    this.disconnectListeners();
    this.element.didOnDisconnected = true;
    this.queueManager.deleteQueue("connectedCallback");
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
      onDisconnectedCallbacks: cloneCbStruct(this.onDisconnectedCallbacks),
      onPropSetCallbacks: cloneCbStruct(this.onPropSetCallbacks),
      onPropUnsetCallbacks: cloneCbStruct(this.onPropUnsetCallbacks),
      onPropChangedCallbacks: cloneCbStruct(this.onPropChangedCallbacks),
      onPromiseResolvedCallbacks: cloneCbStruct(
        this.onPromiseResolvedCallbacks
      ),
      onPromiseRejectedCallbacks: cloneCbStruct(
        this.onPromiseRejectedCallbacks
      ),
      onBroadcastCallbacks: cloneCbStruct(this.onBroadcastCallbacks),
      onEventCallbacks: cloneCbStruct(this.onEventCallbacks),
      onEventDefaultCallbacks: cloneCbStruct(this.onEventDefaultCallbacks),
    });
  }
  static registerLifecycle(obj, name, fn) {
    if (!obj[name]) obj[name] = [];
    if (!obj[name].includes(fn)) {
      obj[name].push(fn);
      // check effector src, create effector (upstream? due to validators?), push to queue manager
    }
    return this;
  }
  static unregisterLifecycle(obj, name, fn) {
    if (!obj[name]) obj[name] = [];
    const arr = obj[name];
    // regardless of where reference is picked from, it should find the fn
    obj[name] = arr.filter((cb) => cb !== fn && cb._effectorSrc !== fn);
    return this;
  }
  static eachVal(_propNames: string | string[], fn: AnyFunction) {
    (Array.isArray(_propNames) ? _propNames : [_propNames]).forEach(fn);
    return this;
  }
  static onConstructed(fn) {
    return this.registerLifecycle(this, "onConstructedCallbacks", effector(fn));
  }
  static offConstructed(fn) {
    return this.unregisterLifecycle(this, "onConstructedCallbacks", fn);
  }
  static onConnected(fn) {
    return this.registerLifecycle(this, "onConnectedCallbacks", effector(fn));
  }
  static offConnected(fn) {
    return this.unregisterLifecycle(this, "onConnectedCallbacks", fn);
  }
  static onAdopted(fn) {
    return this.registerLifecycle(this, "onAdoptedCallbacks", effector(fn));
  }
  static offAdopted(fn) {
    return this.unregisterLifecycle(this, "onAdoptedCallbacks", fn);
  }
  static onDisconnected(fn) {
    return this.registerLifecycle(
      this,
      "onDisconnectedCallbacks",
      effector(fn)
    );
  }
  static offDisconnected(fn) {
    return this.unregisterLifecycle(this, "onDisconnectedCallbacks", fn);
  }
  static onPropSet(names, fn) {
    return this.eachVal(names, (name) => {
      const propConfig = this.getPropConfig({ prop: name });
      this.registerLifecycle(
        this.onPropSetCallbacks,
        name,
        effector(fn, {
          preValidator: ([_, changeData]: [any, PropChangedData]) =>
            propIsTruthy(changeData.newValue, propConfig!.type),
          postValidator: (_, mutation) => {
            // partial state of child elements allowed in own handlers. e.g. .onPropSet("myElement", () => ({myElement: {addListener: [...]}}))
            if (
              mutation[name] &&
              !isChildPartialState(mutation[name], propConfig!)
            ) {
              throw new NucleusError(
                `Cannot set prop ${name} in its own onPropSet handler.`
              );
            }
            return true;
          },
        })
      );
    });
  }
  static offPropSet(names, fn) {
    return this.eachVal(names, (propName) =>
      this.unregisterLifecycle(this.onPropSetCallbacks, propName, fn)
    );
  }
  static onPropUnset(names, fn) {
    return this.eachVal(names, (name) => {
      const propConfig = this.getPropConfig({ prop: name });
      this.registerLifecycle(
        this.onPropUnsetCallbacks,
        name,
        effector(fn, {
          preValidator: ([_, changeData]: [any, PropChangedData]) =>
            !propIsTruthy(changeData.newValue, propConfig!.type),
          postValidator: (_, mutation) => {
            if (
              name in mutation &&
              !mutation[name] &&
              !isChildPartialState(mutation[name], propConfig!)
            ) {
              throw new NucleusError(
                `Cannot unset prop ${name} in its own onPropUnset handler.`
              );
            }
            return true;
          },
        })
      );
    });
  }
  static offPropUnset(names, fn) {
    return this.eachVal(names, (propName) =>
      this.unregisterLifecycle(this.onPropUnsetCallbacks, propName, fn)
    );
  }
  static onPropChanged(names, fn) {
    return this.eachVal(names, (name) => {
      const propConfig = this.getPropConfig({ prop: name });
      this.registerLifecycle(
        this.onPropChangedCallbacks,
        name,
        effector(fn, {
          postValidator: (_, mutation) => {
            if (
              name in mutation &&
              !isChildPartialState(mutation[name], propConfig!)
            ) {
              throw new NucleusError(
                `Cannot change prop ${name} in its own onPropChanged handler.`
              );
            }
            return true;
          },
        })
      );
    });
  }
  static offPropChanged(names, fn) {
    return this.eachVal(names, (name) =>
      this.unregisterLifecycle(this.onPropChangedCallbacks, name, fn)
    );
  }
  static onPromiseResolved(names, fn) {
    return this.eachVal(names, (name) =>
      this.registerLifecycle(
        this.onPromiseResolvedCallbacks,
        name,
        effector(fn)
      )
    );
  }
  static offPromiseResolved(names, fn) {
    return this.eachVal(names, (name) =>
      this.unregisterLifecycle(this.onPromiseResolvedCallbacks, name, fn)
    );
  }
  static onPromiseRejected(names, fn) {
    return this.eachVal(names, (name) =>
      this.registerLifecycle(
        this.onPromiseRejectedCallbacks,
        name,
        effector(fn)
      )
    );
  }
  static offPromiseRejected(names, fn) {
    return this.eachVal(names, (name) =>
      this.unregisterLifecycle(this.onPromiseRejectedCallbacks, name, fn)
    );
  }
  static onBroadcast(names, fn) {
    return this.eachVal(names, (name) =>
      this.registerLifecycle(this.onBroadcastCallbacks, name, effector(fn))
    );
  }
  static offBroadcast(names, fn) {
    return this.eachVal(names, (name) =>
      this.unregisterLifecycle(this.onBroadcastCallbacks, name, fn)
    );
  }
  static onEvent(names, fn) {
    return this.eachVal(names, (name) =>
      this.registerLifecycle(
        this.onEventCallbacks,
        name,
        effector(fn, {
          omitElementArg: true,
        })
      )
    );
  }
  static offEvent(names, fn) {
    return this.eachVal(names, (name) =>
      this.unregisterLifecycle(this.onEventCallbacks, name, fn)
    );
  }
  static onEventDefault(names, fn) {
    return this.eachVal(names, (name) =>
      this.registerLifecycle(
        this.onEventDefaultCallbacks,
        name,
        effector(fn, {
          omitElementArg: true,
          processAfterSyncHandlers: true,
          preValidator: ([element, e]) =>
            element === (e as Event).target && !(e as Event).defaultPrevented,
          postValidator: ([_, e], mutation) => {
            if ((e as Event).type === mutation?.emit?.[0]) {
              throw new NucleusError(
                `Cannot emit event "${
                  (e as Event).type
                }" in its own onEventDefault handler.`
              );
            }
            return true;
          },
        })
      )
    );
  }
  static offEventDefault(names, fn) {
    return this.eachVal(names, (name) =>
      this.unregisterLifecycle(this.onEventDefaultCallbacks, name, fn)
    );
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
      ...Object.keys(this.onPromiseResolvedCallbacks),
      ...Object.keys(this.onPromiseRejectedCallbacks),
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
      .map((propConfig) => camelToDash(propConfig.attr as string));
  }
  setAttr(
    name: string,
    value: string | null | undefined | unknown,
    type = this.subClass.getPropConfig({ attr: name })?.type
  ) {
    if (type) setAttrFromProp(this.element, name, value, type);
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
          this.queueManager.createQueue(propName);
        }
      });
    }
  }
  getProp(
    name: string,
    propConfig = this.subClass.getPropConfig({
      prop: name,
    })
  ) {
    if (propConfig) {
      if (this.props.hasOwnProperty(name) || !propConfig.attr) {
        /*
          This first condidtion is used by all props and some attrs.
          In the case of attrs, this is a half-perf optimization.
          If the attr is in observedAttributes, we store
          it in props object (in attributeChangedCallback)
          and can therefore pull the value directly from there
          If it's not, we call getAttribute() and parse it.
          TODO determine if it's faster to have all attrs notify
          and read them all from props
        */
        return this.props[name];
      } else {
        const attrName = propConfig.attr as string;
        const attr = this.element.getAttribute(attrName);
        return attrToProp(attr, propConfig.type);
      }
    }
  }
  setProp(
    name: string,
    value: unknown,
    propConfig = this.subClass.getPropConfig({ prop: name })
  ) {
    if (propConfig) {
      const attrName = propConfig.attr;
      const oldVal = this.getProp(name, propConfig);
      if (value !== oldVal) {
        if (attrName) {
          this.setAttr(attrName, value, propConfig.type);
        } else {
          const oldVal =
            this.props[name] === undefined ? null : this.props[name];
          if (oldVal !== value) {
            if (propConfig.type === "element") {
              if (value === null) {
                this.props[name] = value;
                // if removing reference to element, hard reset the queue
                this.queueManager.createQueue(name);
              } else {
                this.props[name] = value;
                this.queueManager.getQueue(name).resolve(value);
              }
            } else if (propConfig.type === "promise") {
              this.props[name] = wrapPromiseAsCancellable(
                value as Promise<unknown>
              );
            } else if (propConfig.type === "effector") {
              this.props[name] = effector(value as AnyFunction, {
                omitElementArg: true,
              }).bind(this.element);
            } else {
              this.props[name] = value;
            }
            if (propConfig.notify) {
              this.triggerPropCbs?.(name, oldVal, value, propConfig);
            }
          }
        }
      }
    }
  }

  // Nucleus use only
  static setup(config: Config, NucleusElement: typeof NucleusElementType) {
    this.config = buildConfig(config);
    if (import.meta.env.DEV) {
      warnNonDashedAttrs(this);
      warnDataAndAriaAttrs(this);
    }
    this.onConnectedCallbacks = [];
    this.onConstructedCallbacks = [];
    this.onAdoptedCallbacks = [];
    this.onDisconnectedCallbacks = [];
    this.onPropSetCallbacks = {};
    this.onPropUnsetCallbacks = {};
    this.onPropChangedCallbacks = {};
    this.onPromiseResolvedCallbacks = {};
    this.onPromiseRejectedCallbacks = {};
    this.onBroadcastCallbacks = {};
    this.onEventCallbacks = {};
    this.onEventDefaultCallbacks = {};
    // setup element and associate
    NucleusElement.NucleusInternal = this;
    this.NucleusElement = NucleusElement;
  }
  private triggerPropCbs(
    name: string,
    oldValue: unknown,
    newValue: unknown,
    propConfig: BuiltPropConfig
  ) {
    const _triggerHandlers = () => {
      const changeData = { name, oldValue, newValue };
      [
        ...getLifecycleHandlers(
          this.subClass.onPropChangedCallbacks,
          changeData.name
        ),
        ...getLifecycleHandlers(
          this.subClass.onPropUnsetCallbacks,
          changeData.name
        ),
        ...getLifecycleHandlers(
          this.subClass.onPropSetCallbacks,
          changeData.name
        ),
      ].forEach((handler) => handler.call(this.element, changeData));
    };
    /*
      If prop is configured with eagerHandlers, trigger prop handlers
      immediately after construction, prior to element connection.
      If not, check if element is connected and run sync. If not,
      queue handlers to run after connection (and .onConnected()).
    */
    if (propConfig.eagerHandlers) {
      _triggerHandlers();
    } else {
      const queue = this.queueManager.getQueue("connectedCallback");
      queue.onResolved(() => {
        _triggerHandlers();
        queue.offResolved(_triggerHandlers);
      });
    }
  }
  reconnectListeners() {
    // Reconnect listeners in scenario where element is disconnected and reconnected
    // Also reconnects listeners for linked, built-in elements
    CommonElement.internal_reconnectEventListeners.apply(this.element, []);
    CommonElement.internal_reconnectBroadcastListeners.apply(this.element, []);
    Object.values(this.props)
      .filter(isBuiltInElement)
      .forEach((el) => {
        CommonElement.internal_reconnectEventListeners.apply(el, []);
        CommonElement.internal_reconnectBroadcastListeners.apply(el, []);
      });
  }
  disconnectListeners() {
    // Disconnect all listeners to prevent memory leaks
    // Also disconnects listeners for linked, built-in elements
    CommonElement.internal_disconnectEventListeners.apply(this.element, []);
    CommonElement.internal_disconnectBroadcastListeners.apply(this.element, []);
    Object.values(this.props)
      .filter(isBuiltInElement)
      .forEach((el) => {
        CommonElement.internal_disconnectEventListeners.apply(el, []);
        CommonElement.internal_disconnectBroadcastListeners.apply(el, []);
      });
  }

  setConfiguredRenderRoot() {
    const rootConfig = this.subClass.config?.renderRoot;
    if (rootConfig) {
      const renderRoot = rootConfig.shadow
        ? this.element.attachShadow({
            mode: rootConfig.shadow,
          })
        : this.element;
      let defaultRenderRootElement;
      defaultRenderRootElement = createElement(
        rootConfig.tag,
        rootConfig.shadow
          ? {
              style: "display: contents;",
            }
          : {}
      );
      renderRoot.append(
        ...[
          defaultRenderRootElement,
          rootConfig.defaultSlots &&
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
      if (defaultRenderRootElement) {
        this.element.renderRoot = defaultRenderRootElement;
      }
    }
  }
}
