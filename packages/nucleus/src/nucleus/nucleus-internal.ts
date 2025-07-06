import { camelToDash, createElement, toArray } from "../common";
import { QueueManager } from "../common/queue-manager";
import { BatchManager } from "../common/batch-manager";
import CommonElement from "./common-element";
import { Nucleus } from "./nucleus";
import type NucleusElementType from "./nucleus-element";
import { NucleusError } from "./nucleus-error";
import type {
  AnyFunction,
  BuiltConfig,
  OptsConfig,
  EventListenerArgs,
  LifecycleEntries,
  Obj,
  EffectorOptions,
} from "./types";
import {
  attrToProp,
  bindEffector,
  buildConfig,
  effector,
  formatPromiseEffectorArgs,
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
  promiseResolvedCallbacks: [],
  promiseRejectedCallbacks: [],
  promiseCancelledCallbacks: [],
  broadcastCallbacks: [],
  eventCallbacks: [],
  eventDefaultCallbacks: [],
  effectCallbacks: [],
};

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

  static NucleusElement: typeof NucleusElementType;

  element: NucleusElementType;
  subClass: typeof NucleusInternal;

  eventListeners: EventListenerArgs[] = [];
  disconnectedEventListeners: EventListenerArgs[] = [];
  broadcastListeners: EventListenerArgs[] = [];
  disconnectedBroadcastListeners: EventListenerArgs[] = [];
  props: Obj = {};
  queueManager = new QueueManager();
  batchManager: BatchManager;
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
      Object.fromEntries(
        Object.entries(LIFECYCLE_HANDLER_TYPES).map(([lifecycleName]) => [
          lifecycleName,
          this[lifecycleName].map(([names, handler, opts]) => [
            [...names],
            handler,
            opts,
          ]),
        ])
      )
    );
  }
  static onConstructed(fn) {
    return this.registerLifecycle("constructedCallbacks", [], fn, {});
  }
  static offConstructed(fn) {
    return this.unregisterLifecycle("constructedCallbacks", [], fn);
  }
  static onConnected(fn) {
    return this.registerLifecycle("connectedCallbacks", [], fn, {});
  }
  static offConnected(fn) {
    return this.unregisterLifecycle("connectedCallbacks", [], fn);
  }
  static onAdopted(fn) {
    return this.registerLifecycle("adoptedCallbacks", [], fn, {});
  }
  static offAdopted(fn) {
    return this.unregisterLifecycle("adoptedCallbacks", [], fn);
  }
  static onDisconnected(fn) {
    return this.registerLifecycle("disconnectedCallbacks", [], fn, {});
  }
  static offDisconnected(fn) {
    return this.unregisterLifecycle("disconnectedCallbacks", [], fn);
  }
  static onPropSet(_names, fn) {
    const names = toArray(_names);
    this.registerLifecycle("effectCallbacks", [...names, "isMounted"], fn, {
      preValidator: ([element, previous]) => {
        return (
          element.isMounted &&
          Object.keys(previous).find(
            (name) =>
              names.includes(name) &&
              propIsTruthy(
                element[name],
                this.getPropConfig({ prop: name })!.type
              )
          )
        );
      },
      postValidator: (_, mutation) => {
        return names.every((name) => {
          // partial state of child elements allowed in own handlers. e.g. .onPropSet("myElement", () => ({myElement: {addListener: [...]}}))
          if (
            mutation[name] &&
            !isChildPartialState(
              mutation[name],
              this.getPropConfig({ prop: name })!
            )
          ) {
            throw new NucleusError(
              `Cannot set prop ${name} in its own onPropSet handler.`
            );
          }
          return true;
        });
      },
    });
    return this;
  }
  static offPropSet(_names, fn) {
    return this.unregisterLifecycle(
      "effectCallbacks",
      [...toArray(_names), "isMounted"],
      fn
    );
  }
  static onPropUnset(_names, fn) {
    const names = toArray(_names);
    this.registerLifecycle("effectCallbacks", names, fn, {
      preValidator: ([element, previous]) =>
        !!Object.keys(previous).find(
          (name) =>
            names.includes(name) &&
            !propIsTruthy(
              element[name],
              this.getPropConfig({ prop: name })!.type
            )
        ),
      postValidator: (_, mutation) => {
        return names.every((name) => {
          if (
            name in mutation &&
            !mutation[name] &&
            !isChildPartialState(
              mutation[name],
              this.getPropConfig({ prop: name })!
            )
          ) {
            throw new NucleusError(
              `Cannot unset prop ${name} in its own onPropUnset handler.`
            );
          }
          return true;
        });
      },
    });
    return this;
  }
  static offPropUnset(names, fn) {
    return this.unregisterLifecycle("effectCallbacks", names, fn);
  }
  static onPropChanged(_names, fn) {
    const names = toArray(_names);
    this.registerLifecycle("effectCallbacks", [...names, "isMounted"], fn, {
      preValidator: ([element, previous]) =>
        (element as NucleusElementType).isMounted &&
        !!Object.keys(previous).find((name) => names.includes(name)),
      postValidator: (_, mutation) => {
        return names.every((name) => {
          if (
            name in mutation &&
            !isChildPartialState(
              mutation[name],
              this.getPropConfig({ prop: name })!
            )
          ) {
            throw new NucleusError(
              `Cannot change prop ${name} in its own onPropChanged handler.`
            );
          }
          return true;
        });
      },
    });
    return this;
  }
  static offPropChanged(_names, fn) {
    return this.unregisterLifecycle(
      "effectCallbacks",
      [...toArray(_names), "isMounted"],
      fn
    );
  }
  static onEffect(names, fn) {
    this.registerLifecycle("effectCallbacks", names, fn, {});
    return this;
  }
  static offEffect(names, fn) {
    return this.unregisterLifecycle("effectCallbacks", names, fn);
  }
  static onPromiseResolved(names, fn) {
    return this.registerLifecycle("promiseResolvedCallbacks", names, fn, {
      formatArgs: formatPromiseEffectorArgs("resolved"),
    });
  }
  static offPromiseResolved(names, fn) {
    return this.unregisterLifecycle("promiseResolvedCallbacks", names, fn);
  }
  static onPromiseRejected(names, fn) {
    return this.registerLifecycle("promiseRejectedCallbacks", names, fn, {
      formatArgs: formatPromiseEffectorArgs("rejected"),
    });
  }
  static offPromiseRejected(names, fn) {
    return this.unregisterLifecycle("promiseRejectedCallbacks", names, fn);
  }
  static onPromiseCancelled(names, fn) {
    return this.registerLifecycle("promiseCancelledCallbacks", names, fn, {
      formatArgs: formatPromiseEffectorArgs("cancelled"),
    });
  }
  static offPromiseCancelled(names, fn) {
    return this.unregisterLifecycle("promiseCancelledCallbacks", names, fn);
  }
  static onBroadcast(names, fn) {
    return this.registerLifecycle("broadcastCallbacks", names, fn);
  }
  static offBroadcast(names, fn) {
    return this.unregisterLifecycle("broadcastCallbacks", names, fn);
  }
  static onEvent(names, fn) {
    return this.registerLifecycle("eventCallbacks", names, fn, {
      omitElementArg: true,
    });
  }
  static offEvent(names, fn) {
    return this.unregisterLifecycle("eventCallbacks", names, fn);
  }
  static onEventDefault(names, fn) {
    return this.registerLifecycle("eventDefaultCallbacks", names, fn, {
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
    });
  }
  static offEventDefault(names, fn) {
    return this.unregisterLifecycle("eventDefaultCallbacks", names, fn);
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
      this[name] = value.map((entry) => [...entry[0], entry[1], entry[2]]);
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
  private static registerLifecycle(
    lifecycleName: keyof typeof LIFECYCLE_HANDLER_TYPES,
    _names: string | string[],
    fn: AnyFunction,
    opts: EffectorOptions = {}
  ) {
    // make unique
    const names = toArray(_names).filter((v, i, a) => a.indexOf(v) === i);
    this[lifecycleName].push([names, effector(fn, opts), opts]);
    return this;
  }
  private static unregisterLifecycle(
    lifecycleName: keyof typeof LIFECYCLE_HANDLER_TYPES,
    _names: string | string[],
    fn: AnyFunction
  ) {
    const names = toArray(_names).filter((v, i, a) => a.indexOf(v) === i);
    // if all names match entry[0], remove the entire entry
    // if some names match entry[0], remove the matching names from entry[0]
    this[lifecycleName] = this[lifecycleName].filter(
      ([entryNames, entryFn]) => {
        // @ts-ignore
        if (entryFn === fn || entryFn === fn._effectorSrc) {
          entryNames = entryNames.filter((name) => !names.includes(name));
          if (entryNames.length === 0) {
            return false;
          }
        }
        return true;
      }
    );
    return this;
  }
  private static setPropNotifyConfigs() {
    const allPropNames = this.effectCallbacks.flatMap(([names]) => names);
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
      .map((propConfig) => camelToDash(propConfig.attr as string));
  }

  /* --- PROTECTED: INSTANCE LIFECYCLE CALLBACKS --- */
  constructor(element: NucleusElementType) {
    this.element = element;
    this.subClass = this.constructor as unknown as typeof NucleusInternal;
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
    this.subClass.constructedCallbacks.forEach(([_, handler]) => {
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
    this.subClass.connectedCallbacks.forEach(([_, handler]) =>
      handler.call(this.element)
    );
    this.batch(() => {
      this.element.didOnConnected = true;
      this.element.isMounted = true;
    });
    // Be aware that this queue is not in lockstep with didOnConnected, since
    // didOnConnected will stay true even if the element is disconnected
    // By contrast, this queue will be reset in disconnectedCallback.
  }
  connectedMoveCallback() {
    // This method is not supported in all browsers.
    // Additionally, without calling `moveBefore()`, it can be simulated by manually by
    // setting `isMoving=true`, then moving the element, then setting `isMoving=false`.
    this.element.isMoving = true;
    this.subClass.disconnectedCallbacks.forEach(([_, handler]) =>
      handler.call(this.element)
    );
    this.subClass.connectedCallbacks.forEach(([_, handler]) =>
      handler.call(this.element)
    );
    this.element.isMoving = false;
  }
  adoptedCallback() {
    this.subClass.adoptedCallbacks.forEach(([_, handler]) =>
      handler.call(this.element)
    );
    this.element.didOnAdopted = true;
  }
  disconnectedCallback() {
    this.subClass.disconnectedCallbacks.forEach(([_, handler]) =>
      handler.call(this.element)
    );
    this.disconnectListeners();
    this.batch(() => {
      this.element.didOnDisconnected = true;
      this.element.isMounted = false;
    });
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
        this.batchManager.notify(propName, parsedOldVal);
      }
    }
  }

  /* --- PRIVATE: INSTANCE HELPERS --- */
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
          if (propConfig.notify) {
            this.batchManager.notify(name, oldVal);
          }
        }
      }
    }
  }
  private initialize() {
    const promiseHandlerEntries = (
      [
        ["resolved", "onResolved", this.subClass.promiseResolvedCallbacks],
        ["rejected", "onRejected", this.subClass.promiseRejectedCallbacks],
        ["cancelled", "onCancelled", this.subClass.promiseCancelledCallbacks],
      ] as const
    ).flatMap(([promiseState, method, lifecycleEntries]) => {
      return lifecycleEntries.map(([promiseNames, handler]) => {
        promiseNames.forEach((promiseName) => {
          this.queueManager.getQueue(promiseName)[method]((state) => {
            this.batchManager.notify(
              "promise:" + promiseState + ":" + promiseName,
              state.value
            );
          });
        });
        return [
          promiseNames.map((name) => "promise:" + promiseState + ":" + name),
          bindEffector(handler, this.element),
        ];
      });
    });
    this.batchManager = new BatchManager({
      handlers: [
        ...promiseHandlerEntries,
        ...this.subClass.effectCallbacks.map(
          ([names, fn]) => [names, bindEffector(fn, this.element)] as any
        ),
      ],
      // persist old prop values until element is mounted
      clearNotifs: (notifs) => (this.element.isMounted ? {} : notifs),
    });
  }
  private connectListeners() {
    (
      [
        ["addBroadcastListener", this.subClass.broadcastCallbacks],
        ["addListener", this.subClass.eventCallbacks],
        ["addListener", this.subClass.eventDefaultCallbacks],
      ] as const
    ).forEach(([method, lifecycleEntries]) => {
      lifecycleEntries.forEach(([names, handler]) => {
        names.forEach((name) => {
          CommonElement[method].apply(this.element, [
            name,
            handler.bind(this.element),
          ]);
        });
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
        this.batch(() => {
          this.element.renderRoot = defaultRenderRootElement;
        });
      }
    }
  }
  batch(fn: AnyFunction) {
    this.batchManager.lock();
    fn();
    this.batchManager.unlock();
  }
}
