import { attrToProp, createElement, setAttrFromValue } from "../common";
import { BatchHandlers, BatchManager } from "../common/batch-manager";
import { QueueManager } from "../common/queue-manager";
import CommonElement from "./common-element";
import {
  LifecycleConfigs,
  registerLifecycle,
  unregisterLifecycle,
} from "./lifecycle-configs";
import { Nucleus } from "./nucleus";
import type NucleusElementType from "./nucleus-element";
import type {
  AnyFunction,
  BuiltConfig,
  EventListenerArgs,
  LifecycleEntries,
  Obj,
  OptsConfig,
} from "./types";
import {
  buildConfig,
  effector,
  isBuiltInElement,
  stripDefaultsFromConfig,
  warnDataAndAriaAttrs,
  warnNonDashedAttrs,
} from "./utils";

export default class NucleusInternal {
  static config: BuiltConfig;
  static constructedCallbacks: LifecycleEntries;
  static connectedCallbacks: LifecycleEntries;
  static adoptedCallbacks: LifecycleEntries;
  static disconnectedCallbacks: LifecycleEntries;
  static promiseResolvedCallbacks: LifecycleEntries;
  static promiseRejectedCallbacks: LifecycleEntries;
  static promiseCancelledCallbacks: LifecycleEntries;
  static broadcastCallbacks: LifecycleEntries;
  static eventCallbacks: LifecycleEntries;
  static eventDefaultCallbacks: LifecycleEntries;
  static effectCallbacks: LifecycleEntries;
  static propUnsetCallbacks: LifecycleEntries;
  static propSetCallbacks: LifecycleEntries;
  static propChangedCallbacks: LifecycleEntries;
  static batchLinkFns: AnyFunction[];
  static batchHandlers: BatchHandlers;

  static NucleusElement: typeof NucleusElementType;

  element: NucleusElementType;
  internalConstructor: typeof NucleusInternal;

  eventListeners: EventListenerArgs[] = [];
  disconnectedEventListeners: EventListenerArgs[] = [];
  broadcastListeners: EventListenerArgs[] = [];
  disconnectedBroadcastListeners: EventListenerArgs[] = [];
  props: Obj = {};
  queueManager = new QueueManager();
  batchManager: BatchManager;
  debug?: {
    instructions: {
      getTrace: () => string;
      trigger: any;
      instruction: Obj;
    }[];
    lockLevels: string[];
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
      // @ts-ignore
      this.NucleusElement.observedAttributes = this.getObservedAttrs();
      this.buildBatching();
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
      Object.fromEntries(
        LifecycleConfigs.map(({ key }) => [
          key,
          this[key].map(([names, handler, opts]) => [
            [...names],
            handler,
            opts,
          ]),
        ])
      )
    );
  }
  static onConstructed(fn) {
    return registerLifecycle(this, "constructedCallbacks", [], fn);
  }
  static offConstructed(fn) {
    return unregisterLifecycle(this, "constructedCallbacks", [], fn);
  }
  static onConnected(fn) {
    return registerLifecycle(this, "connectedCallbacks", [], fn);
  }
  static offConnected(fn) {
    return unregisterLifecycle(this, "connectedCallbacks", [], fn);
  }
  static onAdopted(fn) {
    return registerLifecycle(this, "adoptedCallbacks", [], fn);
  }
  static offAdopted(fn) {
    return unregisterLifecycle(this, "adoptedCallbacks", [], fn);
  }
  static onEffect(names, fn) {
    return registerLifecycle(this, "effectCallbacks", names, fn);
  }
  static offEffect(names, fn) {
    return unregisterLifecycle(this, "effectCallbacks", names, fn);
  }
  static onPropUnset(names, fn) {
    return registerLifecycle(this, "propUnsetCallbacks", names, fn);
  }
  static offPropUnset(names, fn) {
    return unregisterLifecycle(this, "propUnsetCallbacks", names, fn);
  }
  static onPropSet(names, fn) {
    return registerLifecycle(this, "propSetCallbacks", names, fn);
  }
  static offPropSet(names, fn) {
    return unregisterLifecycle(this, "propSetCallbacks", names, fn);
  }
  static onPropChanged(names, fn) {
    return registerLifecycle(this, "propChangedCallbacks", names, fn);
  }
  static offPropChanged(names, fn) {
    return unregisterLifecycle(this, "propChangedCallbacks", names, fn);
  }
  static onPromiseResolved(names, fn) {
    return registerLifecycle(this, "promiseResolvedCallbacks", names, fn);
  }
  static offPromiseResolved(names, fn) {
    return unregisterLifecycle(this, "promiseResolvedCallbacks", names, fn);
  }
  static onPromiseRejected(names, fn) {
    return registerLifecycle(this, "promiseRejectedCallbacks", names, fn);
  }
  static offPromiseRejected(names, fn) {
    return unregisterLifecycle(this, "promiseRejectedCallbacks", names, fn);
  }
  static onPromiseCancelled(names, fn) {
    return registerLifecycle(this, "promiseCancelledCallbacks", names, fn);
  }
  static offPromiseCancelled(names, fn) {
    return unregisterLifecycle(this, "promiseCancelledCallbacks", names, fn);
  }
  static onBroadcast(names, fn) {
    return registerLifecycle(this, "broadcastCallbacks", names, fn);
  }
  static offBroadcast(names, fn) {
    return unregisterLifecycle(this, "broadcastCallbacks", names, fn);
  }
  static onEvent(names, fn) {
    return registerLifecycle(this, "eventCallbacks", names, fn);
  }
  static offEvent(names, fn) {
    return unregisterLifecycle(this, "eventCallbacks", names, fn);
  }
  static onEventDefault(names, fn) {
    return registerLifecycle(this, "eventDefaultCallbacks", names, fn);
  }
  static offEventDefault(names, fn) {
    return unregisterLifecycle(this, "eventDefaultCallbacks", names, fn);
  }
  static onDisconnected(fn) {
    return registerLifecycle(this, "disconnectedCallbacks", [], fn);
  }
  static offDisconnected(fn) {
    return unregisterLifecycle(this, "disconnectedCallbacks", [], fn);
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
    // create new "static" properties per subclass of NucleusInternal
    LifecycleConfigs.forEach(({ key }) => (this[key] = []));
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
  private static setPropNotifyConfigs() {
    const allPropNames = [
      ...this.effectCallbacks,
      ...this.propUnsetCallbacks,
      ...this.propSetCallbacks,
      ...this.propChangedCallbacks,
    ].flatMap(([names]) => names);
    Object.values(this.config.props ?? {}).forEach((propConfig) => {
      // do not observe attr if no prop callbacks are registered for it
      propConfig.notify = allPropNames.includes(propConfig.prop);
    });
  }
  private static getObservedAttrs() {
    return Object.values(this.config.props ?? {})
      .filter((propConfig) => {
        return propConfig.notify && propConfig.attr;
      })
      .map((propConfig) => propConfig.attr);
  }
  private static buildBatching() {
    const linkTracker = {};
    this.batchLinkFns = [];
    this.batchHandlers = [];
    Object.values(LifecycleConfigs).forEach((c) => {
      if (c.key && c.isBatched) {
        const batchPrefix = c.batchPrefix || "";
        const lifecycleEntries = this[c.key];
        lifecycleEntries.forEach((lifecycleEntry) => {
          const [batchNames, handler] = lifecycleEntry;
          if (c.triggerFn) {
            batchNames.forEach((batchName) => {
              if (!linkTracker[batchPrefix + batchName]) {
                linkTracker[batchPrefix + batchName] = true;
                this.batchLinkFns.push((instance) => {
                  c.triggerFn?.(instance, batchPrefix, batchName);
                });
              }
            });
          }
          this.batchHandlers.push([
            batchNames.map((batchName) => batchPrefix + batchName),
            handler,
            c.batchExecFn,
          ]);
        });
      }
    });
  }

  /* --- PROTECTED: INSTANCE LIFECYCLE CALLBACKS --- */
  constructor(element: NucleusElementType) {
    this.element = element;
    this.internalConstructor = this
      .constructor as unknown as typeof NucleusInternal;
    this.initialize();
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
    this.internalConstructor.constructedCallbacks.forEach(([_, handler]) => {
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
    if (this.element.wasMounted) {
      this.reconnectListeners();
    } else {
      this.setConfiguredRenderRoot();
      this.linkBatching();
      this.connectListeners();
    }
    this.internalConstructor.connectedCallbacks.forEach(([_, handler]) =>
      handler.call(this.element)
    );
    this.element.isMounted = true;
  }
  connectedMoveCallback() {
    // This method is not supported in all browsers.
    // Additionally, without calling `moveBefore()`, it can be simulated by manually by
    // setting `isMoving=true`, then moving the element, then setting `isMoving=false`.
    this.element.isMoving = true;
    this.internalConstructor.disconnectedCallbacks.forEach(([_, handler]) =>
      handler.call(this.element)
    );
    this.internalConstructor.connectedCallbacks.forEach(([_, handler]) =>
      handler.call(this.element)
    );
    this.element.isMoving = false;
  }
  adoptedCallback() {
    this.internalConstructor.adoptedCallbacks.forEach(([_, handler]) =>
      handler.call(this.element)
    );
    this.element.isAdopted = true;
  }
  disconnectedCallback() {
    this.internalConstructor.disconnectedCallbacks.forEach(([_, handler]) =>
      handler.call(this.element)
    );
    this.disconnectListeners();
    this.batch(() => {
      this.element.wasMounted = true;
      this.element.isMounted = false;
    });
  }
  attributeChangedCallback(
    name: string,
    oldValue: string | null,
    newValue: string | null
  ) {
    const propConfig = this.internalConstructor.getPropConfig({ attr: name });
    if (propConfig) {
      const propType = propConfig.type;
      const parsedOldVal = attrToProp(oldValue, propType);
      const parsedNewVal = attrToProp(newValue, propType);
      const propName = propConfig.prop;
      if (parsedOldVal !== parsedNewVal) {
        this.props[propName] = parsedNewVal;
        this.batchManager.notify(propName, parsedOldVal);
      }
    }
  }

  /* --- PRIVATE: INSTANCE HELPERS --- */
  private defineProps() {
    if (this.internalConstructor.config.props) {
      Object.keys(this.internalConstructor.config.props).forEach((propName) => {
        const propConfig = this.internalConstructor.config.props[propName];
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
      });
    }
  }
  private getProp(
    name: string,
    propConfig = this.internalConstructor.getPropConfig({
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
    propConfig = this.internalConstructor.getPropConfig({ prop: name })
  ) {
    if (propConfig) {
      const attrName = propConfig.attr;
      const oldVal = this.getProp(name, propConfig);
      if (value !== oldVal) {
        if (attrName) {
          setAttrFromValue(this.element, attrName, value, propConfig.type);
        } else if (oldVal !== value) {
          if (propConfig.type === "promise") {
            this.props[name] = value;

            const queue = this.queueManager.getQueue(name);
            if (oldVal || !value) {
              // if replacing/deleting promise, cancel/reset old queue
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
          if (propConfig.notify) {
            this.batchManager.notify(name, oldVal);
          }
        }
      }
    }
  }
  private initialize() {
    this.batchManager = new BatchManager({
      execHandlerCtx: this.element,
      handlers: this.internalConstructor.batchHandlers,
      // persist old prop values until element is mounted
      clearNotifs: (notifs) => (this.element.isMounted ? {} : notifs),
    });
  }
  private linkBatching() {
    this.internalConstructor.batchLinkFns.forEach((linkFn) => {
      linkFn(this);
    });
  }
  private connectListeners() {
    this.internalConstructor.broadcastCallbacks.forEach(
      ([channelNames, handler]) => {
        channelNames.forEach((channelName) => {
          CommonElement.addBroadcastListener.apply(this.element, [
            channelName,
            handler.bind(this.element),
          ]);
        });
      }
    );
    [
      ...this.internalConstructor.eventCallbacks,
      ...this.internalConstructor.eventDefaultCallbacks,
    ].forEach(([eventNames, handler]) => {
      eventNames.forEach((eventName) => {
        CommonElement.addListener.apply(this.element, [
          eventName,
          handler.bind(this.element),
        ]);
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
    return Object.values(this.internalConstructor.config.props)
      .filter((p) => p.type === "element")
      .map((p) => this.getProp(p.prop, p))
      .filter((el) => isBuiltInElement(el) && this.element.contains(el));
  }
  private setConfiguredRenderRoot() {
    const rootConfig = this.internalConstructor.config?.renderRoot;
    if (rootConfig) {
      const renderRoot = rootConfig.shadow
        ? this.element.attachShadow({
            mode: rootConfig.shadow,
          })
        : this.element;
      const defaultRenderRootElement = createElement(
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
        this.batch(() => {
          this.element.renderRoot = defaultRenderRootElement;
        });
      }
    }
  }
  batch(fn: AnyFunction) {
    const doLock = !this.batchManager.isLocked;
    if (doLock) this.batchManager.lock();
    fn();
    if (doLock) this.batchManager.unlock();
  }
}
