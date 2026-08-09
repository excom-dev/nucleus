import { ListenableElement } from "@excom-dev/listenable-element";
import { Nucleus } from "@excom-dev/nucleus";
import {
  attributesToEntries,
  attributesToObject,
  Converter,
  dashToCamel,
  selectOne,
  setAttr,
} from "@excom-dev/uikit-utils";
import { formToJson } from "@excom-dev/uikit-utils";

const attrFormatters = {
  event: (attr: Attr): [string, string] => [
    dashToCamel(attr.name.replace("detail-", "")),
    attr.value,
  ],
  mutate: (attr: Attr): [string, string] => [
    attr.name.replace("attr-", ""),
    attr.value,
  ],
};

/**
 * Declarative bridge between DOM events and app actions. Listens (default
 * `click`) and either fires custom events, runs native Commands, or mutates
 * a target's attributes. Payload comes from `detail-*` / `attr-*` attributes
 * and an optional `<form>` via `form-ref`.
 *
 * @summary Rewire clicks / inputs into events, commands, or attribute writes.
 *
 * @example
 * <event-handler fire-event="cart-add" detail-sku="sku-1">
 *   Add to cart
 * </event-handler>
 *
 * @example
 * <event-handler
 *   mutate-target
 *   target-ref="#panel"
 *   form-ref=":scope form"
 *   listen-for="change"
 * >
 *   <form>
 *     <input type="checkbox" name="open" />
 *   </form>
 * </event-handler>
 */
export const EventHandler = Nucleus.compose([
  ListenableElement,
  Nucleus({
    tag: "event-handler",
    props: {
      /**
       * @option
       * Where outgoing events / mutations / commands apply. Unset = this
       * element. Supports `:scope` for relative targeting (e.g.
       * `:scope ~ dialog`).
       * @values <CSS Selector>
       */
      targetRef: String,
      /**
       * @option
       * Space-separated event names to dispatch on the target. Each name
       * gets the same merged `detail`. Ignored when `mutate-target` is set.
       * Pair with `detail-*` attributes for static detail fields.
       * @values <EventName>…
       */
      fireEvent: DOMTokenList,
      /**
       * @option
       * Space-separated native Command names to invoke on the target (via a
       * temporary `<button command>`). See the HTML Command API.
       * @values <command>…
       */
      commandName: DOMTokenList,
      /**
       * @option
       * Outgoing events use `bubbles: false` (default: bubble).
       */
      notBubbles: Boolean,
      /**
       * @option
       * Outgoing events use `cancelable: false` (default: cancelable).
       */
      notCancelable: Boolean,
      /**
       * @option
       * Outgoing events use `composed: false` (default: composed / cross
       * shadow roots).
       */
      notComposed: Boolean,
      /**
       * @option
       * `<form>` whose fields merge into event `detail`, or become
       * attributes when `mutate-target` is set.
       * @values <CSS Selector>
       */
      formRef: String,
      /**
       * @option
       * Write attributes on the target instead of firing events. Sources:
       * `attr-*` on this element plus `form-ref` fields.
       */
      mutateTarget: Boolean,
    },
  }),
])
  .defineMethods({
    actionHandler: (element) => {
      const target = (
        element.targetRef
          ? selectOne(element.targetRef, {
              scope: element,
            })
          : element
      ) as HTMLElement;
      if (
        element.mutateTarget &&
        target instanceof HTMLElement &&
        target !== element
      ) {
        const formData = element.formRef
          ? formToJson(
              selectOne(element.formRef, {
                scope: element,
              })
            )
          : {};
        [
          ...Object.entries(formData || {}),
          ...attributesToEntries(
            element.attributes,
            "attr-",
            attrFormatters.mutate
          ),
        ].forEach(([key, value]) => {
          const v = Converter.type(typeof value)?.prop.convert(value);
          setAttr(target, key, v !== undefined ? v : value);
        });
      } else if (element.fireEvent?.length || element.commandName?.length) {
        const { detail, ...otherFormData }: Record<string, unknown> =
          element.formRef
            ? formToJson(
                selectOne(element.formRef, {
                  scope: element,
                })
              )
            : {};
        const detailObj = {
          ...(detail || {}),
          ...attributesToObject(
            element.attributes,
            "detail-",
            attrFormatters.event
          ),
        };
        return [
          // TODO need to revamp Nucleus' event API to support command events and other event constructors
          ...(element.commandName || [])?.map((commandName) => ({
            invokeCommand: [target, { command: commandName, source: element }],
          })),
          ...(element.fireEvent || [])?.map((eventName) => ({
            emit: [
              eventName,
              {
                bubbles: !element.notBubbles,
                cancelable: !element.notCancelable,
                composed: !element.notComposed,
                ...(Object.keys(otherFormData || {}).length
                  ? otherFormData
                  : {}),
                ...(Object.keys(detailObj).length ? { detail: detailObj } : {}),
                target,
              },
            ],
          })),
        ];
      }
    },
    invokeCommand: (_, target, commandData) => {
      // HTML Command Invokers API — not yet in lib.dom typings everywhere.
      const proxy = document.createElement("button") as HTMLButtonElement & {
        commandForElement: Element;
        command: string;
      };
      proxy.style.display = "none";
      document.body.appendChild(proxy);
      proxy.commandForElement = target;
      proxy.command = commandData.command;
      proxy.click();
      proxy.remove();
    },
  })
  .onConnected(
    ({ listenFor, listenForLifecycle, handleEvent, isMoving }) =>
      !isMoving &&
      !listenFor?.length &&
      !listenForLifecycle?.length && {
        addListener: ["click", handleEvent],
      }
  );
