import { CommonElement } from "./common-element";
import { PROTECTED_PROP_NAMES } from "./constants";
import { injectRendererIfNeeded, publicize } from "./devtools-hook";
import {
  LifecycleConfigs,
  registerLifecycle,
  unregisterLifecycle,
} from "./lifecycle-configs";
import type { NucleusElement as TNucleusElement } from "./nucleus-element";
import { NucleusError } from "./nucleus-error";
import type {
  AnyFunction,
  BuiltConfig,
  EventListenerArgs,
  Obj,
  OptsConfig,
  RuntimeConfig,
} from "./types";
import {
  createBuiltConfig,
  createRuntimeConfig,
  isBuiltInElement,
} from "./utils";
import { importDevtools } from "@excom-dev/uikit-devtools";
import { UIKitLogger } from "@excom-dev/uikit-logger";
import {
  BatchHandlers,
  BatchManager,
  Converter,
  createElement,
  QueueManager,
} from "@excom-dev/uikit-utils";

// START DEV UTILS - ONLY IMPORTED IN DEV MODE
const devUtils = importDevtools();
// END DEV UTILS

export class NucleusInternal {
  static builtConfig: BuiltConfig;
  static runtimeConfig: RuntimeConfig;
  static batchLinkFns: AnyFunction[];
  static batchHandlers: BatchHandlers;

  static CustomElement: typeof TNucleusElement;

  ctr: typeof NucleusInternal;

  private element: TNucleusElement;
  private elementRef: WeakRef<TNucleusElement>;

  eventListeners: EventListenerArgs[] = [];
  disconnectedEventListeners: EventListenerArgs[] = [];
  broadcastListeners: EventListenerArgs[] = [];
  disconnectedBroadcastListeners: EventListenerArgs[] = [];
  propStore: Obj = {};
  queueManager = new QueueManager();
  batchManager: BatchManager;
  execDisconnect?: null | (() => void);
  debug?: {
    effects: {
      getTrace: () => string;
      trigger: any;
      effect: Obj;
    }[];
    lockLevels: string[];
  };

  /* --- PUBLIC: STATIC ELEMENT DEFINITION --- */
  static define(
    tag: string = this.builtConfig.tag,
    options: ElementDefinitionOptions | undefined = this.builtConfig
      .definitionOpts
  ) {
    if (!customElements.get(tag)) {
      this.runtimeConfig = createRuntimeConfig(this.builtConfig);
      this.CustomElement.observedAttributes = this.getObservedAttrs();
      this.buildBatching();
      customElements.define(tag, this.CustomElement, options);
      // First define() after a hook is installed registers the renderer.
      // Late-attaching consumers should call `attachDevtools()` instead.
      injectRendererIfNeeded();
    } else {
      UIKitLogger.warn(
        `Attempted to define Nucleus element "${tag}", but it's already defined.`
      );
    }
  }
  static defineMethods(methods: Record<string, AnyFunction>) {
    const entries = Object.entries(methods);
    entries.forEach(([name, fn]) => {
      devUtils?.then((m) => m?.setDebugMethodSignature(fn, name));
      if (typeof fn !== "function") {
        throw new Error(`Method ${name} is not a function`);
      }
      if (PROTECTED_PROP_NAMES.includes(name)) {
        throw new NucleusError(`Cannot use protected name: "${name}"`);
      }
    });
    this.builtConfig.methods.push(...entries);
    return this;
  }
  static onConstructed(fn) {
    return registerLifecycle(this, "constructed", [], fn);
  }
  static offConstructed(fn) {
    return unregisterLifecycle(this, "constructed", [], fn);
  }
  static onConnected(fn) {
    return registerLifecycle(this, "connected", [], fn);
  }
  static offConnected(fn) {
    return unregisterLifecycle(this, "connected", [], fn);
  }
  static onAdopted(fn) {
    return registerLifecycle(this, "adopted", [], fn);
  }
  static offAdopted(fn) {
    return unregisterLifecycle(this, "adopted", [], fn);
  }
  static onError(fn) {
    return registerLifecycle(this, "error", [], fn);
  }
  static offError(fn) {
    return unregisterLifecycle(this, "error", [], fn);
  }
  static onEffect(names, fn) {
    return registerLifecycle(this, "effect", names, fn);
  }
  static offEffect(names, fn) {
    return unregisterLifecycle(this, "effect", names, fn);
  }
  static onPropUnset(names, fn) {
    return registerLifecycle(this, "propUnset", names, fn);
  }
  static offPropUnset(names, fn) {
    return unregisterLifecycle(this, "propUnset", names, fn);
  }
  static onPropSet(names, fn) {
    return registerLifecycle(this, "propSet", names, fn);
  }
  static offPropSet(names, fn) {
    return unregisterLifecycle(this, "propSet", names, fn);
  }
  static onPropChanged(names, fn) {
    return registerLifecycle(this, "propChanged", names, fn);
  }
  static offPropChanged(names, fn) {
    return unregisterLifecycle(this, "propChanged", names, fn);
  }
  static onPromiseResolved(names, fn) {
    return registerLifecycle(this, "promiseResolved", names, fn);
  }
  static offPromiseResolved(names, fn) {
    return unregisterLifecycle(this, "promiseResolved", names, fn);
  }
  static onPromiseRejected(names, fn) {
    return registerLifecycle(this, "promiseRejected", names, fn);
  }
  static offPromiseRejected(names, fn) {
    return unregisterLifecycle(this, "promiseRejected", names, fn);
  }
  static onPromiseCancelled(names, fn) {
    return registerLifecycle(this, "promiseCancelled", names, fn);
  }
  static offPromiseCancelled(names, fn) {
    return unregisterLifecycle(this, "promiseCancelled", names, fn);
  }
  static onBroadcast(names, fn) {
    return registerLifecycle(this, "broadcast", names, fn);
  }
  static offBroadcast(names, fn) {
    return unregisterLifecycle(this, "broadcast", names, fn);
  }
  static onEvent(names, fn) {
    return registerLifecycle(this, "event", names, fn);
  }
  static offEvent(names, fn) {
    return unregisterLifecycle(this, "event", names, fn);
  }
  static onEventDefault(names, fn) {
    return registerLifecycle(this, "eventDefault", names, fn);
  }
  static offEventDefault(names, fn) {
    return unregisterLifecycle(this, "eventDefault", names, fn);
  }
  static onDisconnected(fn) {
    return registerLifecycle(this, "disconnected", [], fn);
  }
  static offDisconnected(fn) {
    return unregisterLifecycle(this, "disconnected", [], fn);
  }

  /* --- PUBLIC: STATIC HELPERS --- */
  static getPropConfig({ attr, prop }: { attr?: string; prop?: string }) {
    return Object.values(this.runtimeConfig.props).find((c) =>
      attr ? c.attr === attr : c.prop === prop
    );
  }

  /* --- PROTECTED: STATIC ELEMENT DEFINITION --- */
  static setup(optsConfig: OptsConfig, CustomElement: typeof TNucleusElement) {
    this.builtConfig = createBuiltConfig(optsConfig);
    importDevtools((m) => {
      m.warnNonDashedAttrs(this);
      m.warnDataAndAriaAttrs(this);
    });
    // setup element and associate
    CustomElement.NucleusInternal = this;
    this.CustomElement = CustomElement;
  }
  private static getObservedAttrs() {
    return Object.values(this.runtimeConfig.props ?? {})
      .filter((propConfig) => propConfig.notify === "attr" && propConfig.attr)
      .map((propConfig) => propConfig.attr as string);
  }
  private static buildBatching() {
    const linkTracker = {};
    this.batchLinkFns = [];
    this.batchHandlers = [];
    Object.values(LifecycleConfigs).forEach((c) => {
      if (c.key && c.isBatched) {
        const batchPrefix = c.batchPrefix || "";
        const lifecycleEntries = this.runtimeConfig.lifecycles[c.key];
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
  constructor(element: TNucleusElement) {
    this.element = element;
    this.elementRef = new WeakRef(element);
    this.ctr = this.constructor as unknown as typeof NucleusInternal;
    // defineProps should be called before methods are defined,
    // since methods are currently allowed to be defined in props.
    this.defineProps();
    this.ctr.runtimeConfig.methods.forEach(([name, fn]) => {
      this.element[name] = fn.bind(this.elementRef);
    });
    this.batchManager = new BatchManager({
      execHandlerCtx: this.element,
      handlers: this.ctr.batchHandlers,
      // persist old prop values until element is mounted
      clearNotifs: (notifs) =>
        this.element.isMounted || this.element.wasMounted ? {} : notifs,
    });
    this.batchManager.notify("message:constructed", null);
    publicize(["nucleus", "constructed"], {
      weakElement: this.elementRef,
      tag: this.ctr.builtConfig.tag,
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
    const execConnect = () => {
      const isFirstMount = !this.element.wasMounted;
      if (this.element.wasMounted) {
        this.reconnectListeners();
      } else {
        this.setConfiguredRenderRoot();
        this.linkBatching();
        this.connectListeners();
      }
      this.batch(() => {
        this.element.isMounted = true;
        if (!this.element.wasMounted) {
          this.batchManager.notify("message:first-mount", null);
        }
      });
      publicize(["nucleus", "connected"], {
        weakElement: this.elementRef,
        tag: this.ctr.builtConfig.tag,
        isMoving: this.element.isMoving,
        isFirstMount,
      });
    };
    if (!this.execDisconnect) {
      // when fresh connection or element was disconnected for a while
      execConnect();
    } else {
      // when reconnecting synchronously (aka moving, `isMoving`)
      this.element.isMoving = true;
      // prevent microtask disconnect
      this.execDisconnect();
      execConnect();
      this.element.isMoving = false;
    }
  }
  connectedMoveCallback() {
    // - This method is not supported in all browsers.
    // - Probably shouldn't batch these below. Need to run all isMounted=false before all isMounted=true
    this.disconnectedCallback();
    this.connectedCallback();
  }
  adoptedCallback() {
    this.element.isAdopted = true;
  }
  disconnectedCallback() {
    const _execDisconnect = () => {
      this.batch(() => {
        this.element.isAdopted = false;
        this.element.wasMounted = true;
        this.element.isMounted = false;
      });
      this.disconnectListeners();
      publicize(["nucleus", "disconnected"], {
        weakElement: this.elementRef,
        tag: this.ctr.builtConfig.tag,
        isMoving: this.element.isMoving,
      });
    };
    this.execDisconnect = () => {
      _execDisconnect();
      // reset execDisconnect to prevent double execution
      this.execDisconnect = null;
    };
    // if connectedCallback runs sync (before microtask), it will be considered a "move" - onDisconnected() and onConnected() will still be called but with isMoving=true
    queueMicrotask(() => {
      this.execDisconnect?.();
    });
  }
  attributeChangedCallback(
    name: string,
    oldValue: string | null,
    newValue: string | null
  ) {
    const propConfig = this.ctr.getPropConfig({ attr: name });
    if (propConfig) {
      const converter = Converter.type(propConfig.type);
      const parsedOldVal = converter.attr.convert(
        propConfig.deserialize(oldValue)
      );
      const parsedNewVal = converter.attr.convert(
        propConfig.deserialize(newValue)
      );
      const propName = propConfig.prop;
      const tokensEqual = (a: unknown[], b: unknown[]) =>
        Array.isArray(a) &&
        Array.isArray(b) &&
        a.length === b.length &&
        a.every((v, i) => v === b[i]);
      const isTokens = propConfig.type === DOMTokenList;
      // TODO can these be compared as raw attr strings?
      if (
        (!isTokens && parsedOldVal !== parsedNewVal) ||
        (isTokens && !tokensEqual(parsedOldVal, parsedNewVal))
      ) {
        this.propStore[propName] = parsedNewVal;
        this.batchManager.notify(propName, parsedOldVal);
      }
    }
  }

  /* --- PRIVATE: INSTANCE HELPERS --- */
  private defineProps() {
    if (this.ctr.runtimeConfig.props) {
      Object.keys(this.ctr.runtimeConfig.props).forEach((propName) => {
        const propConfig = this.ctr.runtimeConfig.props[propName];
        // properties must be defined this way, since there is no way to dynamically
        // type or set/get the properties of a class. The typing is therefore
        // being done by `Nucleus()`, and setting/getting here.
        Object.defineProperty(this.element, propName, {
          get: () => propConfig.get(this.element, this.propStore, propConfig),
          set: (newValue) => {
            const oldValue = propConfig.get(
              this.element,
              this.propStore,
              propConfig
            );
            if (newValue !== oldValue) {
              propConfig.set(
                this.element,
                this.propStore,
                propConfig,
                newValue
              );
              if (propConfig.notify === "prop") {
                this.batchManager.notify(propName, oldValue);
              }
            }
          },
          configurable: true,
        });
      });
    }
  }
  private linkBatching() {
    this.ctr.batchLinkFns.forEach((linkFn) => linkFn(this));
  }
  private connectListeners() {
    this.ctr.runtimeConfig.lifecycles.broadcast.forEach(
      ([channelNames, handler]) => {
        channelNames.forEach((channelName) => {
          CommonElement.addBroadcastListener.apply(this.element, [
            channelName,
            handler.bind(this.elementRef),
          ]);
        });
      }
    );
    [
      ...this.ctr.runtimeConfig.lifecycles.event,
      ...this.ctr.runtimeConfig.lifecycles.eventDefault,
    ].forEach(([eventNames, handler]) => {
      eventNames.forEach((eventName) => {
        CommonElement.addListener.apply(this.element, [
          eventName,
          handler.bind(this.elementRef),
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
    return Object.values(this.ctr.runtimeConfig.props)
      .filter((p) => p.type === Element || p.type?.prototype instanceof Element)
      .map((p) => p.get.call(this, this.element.attributes, this.propStore, p))
      .filter((el) => isBuiltInElement(el) && this.element.contains(el));
  }
  private setConfiguredRenderRoot() {
    const rootConfig = this.ctr.runtimeConfig.renderRoot;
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
                    const content = document.importNode(
                      templateElement.content as Node,
                      true
                    ) as Element;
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
    try {
      if (doLock) this.batchManager.lock();
      fn();
    } finally {
      if (doLock) {
        // Capture before unlock — flushHandlers clears notifs via clearNotifs.
        const changedProps = Object.keys(this.batchManager.notifs);
        this.batchManager.unlock();
        if (changedProps.length) {
          publicize(["nucleus", "commit"], {
            weakElement: this.elementRef,
            tag: this.ctr.builtConfig.tag,
            changedProps,
          });
        }
      }
    }
  }
}
