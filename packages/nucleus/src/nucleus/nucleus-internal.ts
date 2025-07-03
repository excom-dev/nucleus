import { camelToDash, createElement, isNullish } from "../common";
import { QueueManager } from "../common/queue-manager";
import CommonElement from "./common-element";
import { Nucleus } from "./nucleus";
import type NucleusElementType from "./nucleus-element";
import { NucleusError } from "./nucleus-error";
import type {
  AnyFunction,
  BuiltConfig,
  BuiltPropConfig,
  OptsConfig,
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
  stripDefaultsFromConfig,
  warnDataAndAriaAttrs,
  warnNonDashedAttrs,
} from "./utils";

export const LIFECYCLE_HANDLER_TYPES = {
  constructedCallbacks: [],
  connectedCallbacks: [],
  adoptedCallbacks: [],
  disconnectedCallbacks: [],
  propSetCallbacks: {},
  propUnsetCallbacks: {},
  propChangedCallbacks: {},
  promiseResolvedCallbacks: {},
  promiseRejectedCallbacks: {},
  promiseCancelledCallbacks: {},
  broadcastCallbacks: {},
  eventCallbacks: {},
  eventDefaultCallbacks: {},
};

export default class NucleusInternal {
  static config: BuiltConfig;
  static constructedCallbacks: LifecyleCallbacks;
  static connectedCallbacks: LifecyleCallbacks;
  static adoptedCallbacks: LifecyleCallbacks;
  static disconnectedCallbacks: LifecyleCallbacks;
  static propSetCallbacks: KeyedLifecyleCallbacks;
  static propUnsetCallbacks: KeyedLifecyleCallbacks;
  static propChangedCallbacks: KeyedLifecyleCallbacks;
  static promiseResolvedCallbacks: KeyedLifecyleCallbacks;
  static promiseRejectedCallbacks: KeyedLifecyleCallbacks;
  static promiseCancelledCallbacks: KeyedLifecyleCallbacks;
  static broadcastCallbacks: KeyedLifecyleCallbacks;
  static eventCallbacks: KeyedLifecyleCallbacks;
  static eventDefaultCallbacks: KeyedLifecyleCallbacks;

  static NucleusElement: typeof NucleusElementType;

  element: NucleusElementType;
  subClass: typeof NucleusInternal;

  eventListeners: EventListenerArgs[] = [];
  disconnectedEventListeners: EventListenerArgs[] = [];
  broadcastListeners: EventListenerArgs[] = [];
  disconnectedBroadcastListeners: EventListenerArgs[] = [];
  props: Obj = {};
  queueManager = new QueueManager();
  isLocked: boolean;
  debug: { instructions: { getTrace: () => string; instruction: Obj }[] } = {
    instructions: [],
  };

  /* --- PUBLIC: STATIC ELEMENT DEFINITION --- */
  static define(
    tag: string = this.config.tag,
    options: ElementDefinitionOptions | undefined = this.config.definitionOpts
  ) {
    if (!customElements.get(tag)) {
      // now that all prop callbacks are registered, mutate prop configs by setting notify
      this.addDefaultLifecycleCallbacks();
      this.setPropNotifyConfigs();
      this.NucleusElement.observedAttributes = this.getObservedAttrs();
      customElements.define(tag, this.NucleusElement, options);
    }
  }
  static extend(conf) {
    // TODO: don't like that we're not cloning the callbacks themselves...
    // but given current design, we have to maintain a reference to the old callbacks for calling .off APIs
    const superClassConfig = stripDefaultsFromConfig(this.config);
    const newElement = Nucleus({
      ...superClassConfig,
      ...conf,
      events: {
        ...superClassConfig.events,
        ...conf.events,
      },
      broadcasts: {
        ...superClassConfig.broadcasts,
        ...conf.broadcasts,
      },
      props: {
        ...superClassConfig.props,
        ...conf.props,
      },
    });
    return Object.assign(
      newElement,
      Object.keys(LIFECYCLE_HANDLER_TYPES).reduce((acc, name) => {
        acc[name] = cloneCbStruct(this[name]);
        return acc;
      }, {} as Obj)
    );
  }
  static onConstructed(fn) {
    return this.registerLifecycle(this, "constructedCallbacks", effector(fn));
  }
  static offConstructed(fn) {
    return this.unregisterLifecycle(this, "constructedCallbacks", fn);
  }
  static onConnected(fn) {
    return this.registerLifecycle(this, "connectedCallbacks", effector(fn));
  }
  static offConnected(fn) {
    return this.unregisterLifecycle(this, "connectedCallbacks", fn);
  }
  static onAdopted(fn) {
    return this.registerLifecycle(this, "adoptedCallbacks", effector(fn));
  }
  static offAdopted(fn) {
    return this.unregisterLifecycle(this, "adoptedCallbacks", fn);
  }
  static onDisconnected(fn) {
    return this.registerLifecycle(this, "disconnectedCallbacks", effector(fn));
  }
  static offDisconnected(fn) {
    return this.unregisterLifecycle(this, "disconnectedCallbacks", fn);
  }
  static onPropSet(names, fn) {
    return this.eachVal(names, (name) => {
      const propConfig = this.getPropConfig({ prop: name });
      this.registerLifecycle(
        this.propSetCallbacks,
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
      this.unregisterLifecycle(this.propSetCallbacks, propName, fn)
    );
  }
  static onPropUnset(names, fn) {
    return this.eachVal(names, (name) => {
      const propConfig = this.getPropConfig({ prop: name });
      this.registerLifecycle(
        this.propUnsetCallbacks,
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
      this.unregisterLifecycle(this.propUnsetCallbacks, propName, fn)
    );
  }
  static onPropChanged(names, fn) {
    return this.eachVal(names, (name) => {
      const propConfig = this.getPropConfig({ prop: name });
      this.registerLifecycle(
        this.propChangedCallbacks,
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
      this.unregisterLifecycle(this.propChangedCallbacks, name, fn)
    );
  }
  static onPromiseResolved(names, fn) {
    return this.eachVal(names, (name) =>
      this.registerLifecycle(this.promiseResolvedCallbacks, name, effector(fn))
    );
  }
  static offPromiseResolved(names, fn) {
    return this.eachVal(names, (name) =>
      this.unregisterLifecycle(this.promiseResolvedCallbacks, name, fn)
    );
  }
  static onPromiseRejected(names, fn) {
    return this.eachVal(names, (name) =>
      this.registerLifecycle(this.promiseRejectedCallbacks, name, effector(fn))
    );
  }
  static offPromiseRejected(names, fn) {
    return this.eachVal(names, (name) =>
      this.unregisterLifecycle(this.promiseRejectedCallbacks, name, fn)
    );
  }
  static onPromiseCancelled(names, fn) {
    return this.eachVal(names, (name) =>
      this.registerLifecycle(this.promiseCancelledCallbacks, name, effector(fn))
    );
  }
  static offPromiseCancelled(names, fn) {
    return this.eachVal(names, (name) =>
      this.unregisterLifecycle(this.promiseCancelledCallbacks, name, fn)
    );
  }
  static onBroadcast(names, fn) {
    return this.eachVal(names, (name) =>
      this.registerLifecycle(this.broadcastCallbacks, name, effector(fn))
    );
  }
  static offBroadcast(names, fn) {
    return this.eachVal(names, (name) =>
      this.unregisterLifecycle(this.broadcastCallbacks, name, fn)
    );
  }
  static onEvent(names, fn) {
    return this.eachVal(names, (name) =>
      this.registerLifecycle(
        this.eventCallbacks,
        name,
        effector(fn, {
          omitElementArg: true,
        })
      )
    );
  }
  static offEvent(names, fn) {
    return this.eachVal(names, (name) =>
      this.unregisterLifecycle(this.eventCallbacks, name, fn)
    );
  }
  static onEventDefault(names, fn) {
    return this.eachVal(names, (name) =>
      this.registerLifecycle(
        this.eventDefaultCallbacks,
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
      this.unregisterLifecycle(this.eventDefaultCallbacks, name, fn)
    );
  }

  /* --- PUBLIC: STATIC HELPERS --- */
  static getPropConfig({ attr, prop }: { attr?: string; prop?: string }) {
    return Object.values(this.config.props).find((c) =>
      attr ? c.attr === attr : c.prop === prop
    );
  }

  /* --- PROTECTED: STATIC ELEMENT DEFINITION --- */
  static setup(config: OptsConfig, NucleusElement: typeof NucleusElementType) {
    this.config = buildConfig(config);
    if (import.meta.env.DEV) {
      warnNonDashedAttrs(this);
      warnDataAndAriaAttrs(this);
    }
    Object.entries(LIFECYCLE_HANDLER_TYPES).forEach(([name, value]) => {
      this[name] = Array.isArray(value) ? [...value] : { ...value };
    });
    // setup element and associate
    NucleusElement.NucleusInternal = this;
    this.NucleusElement = NucleusElement;
  }

  /* --- PRIVATE: STATIC HELPERS --- */
  private static addDefaultLifecycleCallbacks() {
    if ("data" in this.config.props) {
      this.onPropSet("data", () => ({
        emit: ["nucleus-provision"],
      }));
    }
  }
  private static registerLifecycle(obj, name, fn) {
    if (!obj[name]) obj[name] = [];
    if (!obj[name].includes(fn)) {
      obj[name].push(fn);
      // check effector src, create effector (upstream? due to validators?), push to queue manager
    }
    return this;
  }
  private static unregisterLifecycle(obj, name, fn) {
    if (!obj[name]) obj[name] = [];
    const arr = obj[name];
    // regardless of where reference is picked from, it should find the fn
    obj[name] = arr.filter((cb) => cb !== fn && cb._effectorSrc !== fn);
    return this;
  }
  private static eachVal(_propNames: string | string[], fn: AnyFunction) {
    (Array.isArray(_propNames) ? _propNames : [_propNames]).forEach(fn);
    return this;
  }
  private static setPropNotifyConfigs() {
    const allLifecycleProps = [
      ...Object.keys(this.propSetCallbacks),
      ...Object.keys(this.propUnsetCallbacks),
      ...Object.keys(this.propChangedCallbacks),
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

  /* --- PROTECTED: INSTANCE LIFECYCLE CALLBACKS --- */
  constructor(element: NucleusElementType) {
    this.element = element;
    this.subClass = this.constructor as unknown as typeof NucleusInternal;
    this.initializeQueues();
    // this.unlock(true);
  }
  constructedCallback() {
    this.defineProps();
    /*
      TODO: there doesn't seem to be a legitimate use case to return
      a promise from the .onConstructed() handlers. If one is returned,
      but subsequent handlers depend on effectors they will not be
      getting synchronously, the element will break. It's too heavy-handed
      at runtime to check for promise returned from handlers here, so
      better just to type-check it.
    */
    this.subClass.constructedCallbacks.forEach((handler) => {
      handler.call(this.element);
    });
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
       // this.connectedCallback();
    */
  }
  connectedCallback() {
    // If reconnecting
    if (this.element.didOnConnected) {
      this.reconnectListeners();
    } else {
      this.setConfiguredRenderRoot();
      this.connectListeners();
    }
    this.subClass.connectedCallbacks.forEach((handler) =>
      handler.call(this.element)
    );
    this.element.isMounted = true;
    this.element.didOnConnected = true;
    // Be aware that this queue is not in lockstep with didOnConnected, since
    // didOnConnected will stay true even if the element is disconnected
    // By contrast, this queue will be reset in disconnectedCallback.
  }
  adoptedCallback() {
    this.subClass.adoptedCallbacks.forEach((handler) =>
      handler.call(this.element)
    );
    this.element.didOnAdopted = true;
  }
  disconnectedCallback() {
    this.subClass.disconnectedCallbacks.forEach((handler) =>
      handler.call(this.element)
    );
    this.disconnectListeners();
    this.element.didOnDisconnected = true;
    this.element.isMounted = false;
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
        this.notify(propName, parsedOldVal, parsedNewVal, propConfig);
      }
    }
  }

  /* --- PRIVATE: INSTANCE HELPERS --- */
  private initializeQueues() {
    Object.entries(this.subClass.promiseResolvedCallbacks).forEach(
      ([name, handlers]) => {
        this.queueManager.getQueue(name).onResolved((state, previousState) => {
          handlers.forEach((handler) =>
            handler.call(this.element, {
              name: name,
              newValue: state.value,
              oldValue: previousState?.value,
            })
          );
        });
      }
    );
    Object.entries(this.subClass.promiseRejectedCallbacks).forEach(
      ([name, handlers]) => {
        this.queueManager.getQueue(name).onRejected((state, previousState) => {
          handlers.forEach((handler) =>
            handler.call(this.element, {
              name: name,
              newValue: state.value,
              oldValue: previousState?.value,
            })
          );
        });
      }
    );
    Object.entries(this.subClass.promiseCancelledCallbacks).forEach(
      ([name, handlers]) => {
        this.queueManager.getQueue(name).onCancelled((state, previousState) => {
          handlers.forEach((handler) =>
            handler.call(this.element, {
              name: name,
              newValue: state.value,
              oldValue: previousState?.value,
            })
          );
        });
      }
    );
  }
  private defineProps() {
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
        if (propConfig.type === "element") {
          this.queueManager.createQueue(propName);
        }
      });
    }
  }
  private getProp(
    name: string,
    propConfig = this.subClass.getPropConfig({
      prop: name,
    })
  ) {
    if (propConfig) {
      const getDefaultValue = () =>
        propConfig.type !== "effector" &&
        propConfig.defaultValue instanceof Function
          ? propConfig.defaultValue.call(this.element, this.element, propConfig)
          : propConfig.defaultValue;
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
        return this.props[name] ?? getDefaultValue();
      } else {
        const attrName = propConfig.attr as string;
        const attr = this.element.getAttribute(attrName);
        return attrToProp(attr, propConfig.type) ?? getDefaultValue();
      }
    }
  }
  private setProp(
    name: string,
    value: unknown,
    propConfig = this.subClass.getPropConfig({ prop: name })
  ) {
    if (propConfig) {
      const attrName = propConfig.attr;
      const oldVal = this.getProp(name, propConfig);
      if (value !== oldVal) {
        if (attrName) {
          setAttrFromProp(this.element, attrName, value, propConfig.type);
        } else if (oldVal !== value) {
          if (["element", "promise"].includes(propConfig.type)) {
            this.props[name] = value;

            const queue = this.queueManager.getQueue(name);
            if (oldVal || !value) {
              // if replacing/deleting element or promise, cancel/reset old queue
              queue.reset();
            }
            if (value) {
              queue.settle(value);
            }
          } else if (propConfig.type === "effector") {
            this.props[name] = effector(value as AnyFunction, {
              omitElementArg: true,
            }).bind(this.element);
          } else {
            this.props[name] = value;
          }
          this.notify?.(name, oldVal, value, propConfig);
        }
      }
    }
  }
  private connectListeners() {
    Object.entries(this.subClass.broadcastCallbacks).forEach(
      ([channelName, handlers]) => {
        handlers.forEach((handler) => {
          CommonElement.addBroadcastListener.apply(this.element, [
            channelName,
            handler.bind(this.element),
          ]);
        });
      }
    );
    [
      ...Object.entries(this.subClass.eventCallbacks),
      ...Object.entries(this.subClass.eventDefaultCallbacks),
    ].forEach(([eventName, handlers]) => {
      handlers.forEach((handler) => {
        CommonElement.addListener.apply(this.element, [eventName, handler]);
      });
    });
  }
  private reconnectListeners() {
    // Reconnect listeners in scenario where element is disconnected and reconnected
    // Also reconnects listeners for linked, built-in elements
    CommonElement.internal_reconnectEventListeners.apply(this.element, []);
    CommonElement.internal_reconnectBroadcastListeners.apply(this.element, []);
    this.getAllRelatedChildElements().forEach((el) => {
      CommonElement.internal_reconnectEventListeners.apply(el, []);
      CommonElement.internal_reconnectBroadcastListeners.apply(el, []);
    });
  }
  private disconnectListeners() {
    // Disconnect all listeners to prevent memory leaks
    // Also disconnects listeners for linked, built-in elements
    CommonElement.internal_disconnectEventListeners.apply(this.element, []);
    CommonElement.internal_disconnectBroadcastListeners.apply(this.element, []);
    this.getAllRelatedChildElements().forEach((el) => {
      CommonElement.internal_disconnectEventListeners.apply(el, []);
      CommonElement.internal_disconnectBroadcastListeners.apply(el, []);
    });
  }
  private getAllRelatedChildElements() {
    return Object.values(this.subClass.config.props)
      .filter((p) => p.type === "element")
      .map((p) => this.getProp(p.prop, p))
      .filter((el) => isBuiltInElement(el) && this.element.contains(el));
  }
  private setConfiguredRenderRoot() {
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
  // lock() {
  //   if (!this.isLocked) {
  //     this.isLocked = true;
  //     this.queueManager.getQueue("isLocked").reset();
  //   }
  // }
  // unlock(override: boolean = false) {
  //   if (this.isLocked || override) {
  //     this.isLocked = false;
  //     this.queueManager.getQueue("isLocked").resolve();
  //   }
  // }
  private notify(
    name: string,
    oldValue: unknown,
    newValue: unknown,
    propConfig: BuiltPropConfig
  ) {
    const triggerHandlers = () => {
      const changeData = { name, oldValue, newValue };
      [
        ...getLifecycleHandlers(
          this.subClass.propChangedCallbacks,
          changeData.name
        ),
        ...getLifecycleHandlers(
          this.subClass.propUnsetCallbacks,
          changeData.name
        ),
        ...getLifecycleHandlers(
          this.subClass.propSetCallbacks,
          changeData.name
        ),
      ].forEach((handler) => {
          handler.call(this.element, changeData);
      });
    };
    // const triggerHandlers = () => {
    //   this.queueManager.getQueue("isLocked").onceResolved(() => {
    //     _triggerHandlers();
    //   });
    // };
    if (name === "isMounted") {
      if (newValue) {
        this.queueManager.getQueue("isMounted").resolve();
      } else {
        this.queueManager.deleteQueue("isMounted");
      }
      triggerHandlers();
    } else {
      /*
        If prop is configured with eagerHandlers, trigger prop handlers
        immediately after construction, prior to element connection.
        If not, check if element is connected and run sync. If not,
        queue handlers to run after connection (and .onConnected()).
      */
      if (propConfig.eagerHandlers) {
        triggerHandlers();
      } else {
        this.queueManager.getQueue("isMounted").onceResolved(triggerHandlers);
      }
    }
  }
}
