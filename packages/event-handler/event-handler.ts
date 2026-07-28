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
 * Declarative event handling element. Listens for one set of events
 * (configured via the inherited `listen-for` / `listen-for-lifecycle`
 * attributes from `ListenableElement`, defaulting to `click`) and either
 * dispatches a different set of events on an optionally configured target element or mutates a
 * target's attributes. The optional payload comes from `detail-*` /
 * `attr-*` attributes and an optionally configured `<form>`.
 *
 * @example
 * <!-- listen for event and dispatch a new event -->
 * <event-handler fire-event="super-form-success" fire-event="login-succeeded">
 *   ...
 * </event-handler>
 * @example
 * <!-- Re-dispatch a click as <my-app-action> on the document with {detail: {source: 'cta'}} in event data -->
 * <event-handler fire-event="my-app-action" detail-source="cta">
 *   Sign up
 * </event-handler>
 *
 * @example
 * <!-- Set a title on a link, based on an input's value -->
 * <event-handler mutate-target target-ref="#my-link" form-ref=":scope form" listen-for="input">
 *   <form>
 *     <input name="title" />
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
       * CSS selector resolved globally. When set, dispatched
       * events fire on (and attribute mutations apply to) the target
       * element. When unset, events fire on itself. Can use :scope in
       * this selector to relatively target elements. (e.g. `:scope ~ form`)
       */
      targetRef: String,
      /**
       * @option
       * Space-separated list of event names to dispatch when a matched
       * input event fires. Each name produces a separate `CustomEvent`
       * with the same merged `detail`. Ignored when `mutate-target` is
       * set.
       */
      fireEvent: DOMTokenList,
      /**
       * @option
       * Space-separated list of command names to execute when a matched
       * input event fires. Uses native Command API by temporarily
       * attaching a hidden button to the document body. See the native
       * Command API for more details.
       */
      commandName: DOMTokenList,
      /**
       * @option
       * Dispatches outgoing events with `bubbles: false`. By default
       * outgoing events bubble.
       */
      notBubbles: Boolean,
      /**
       * @option
       * Dispatches outgoing events with `cancelable: false`. By default
       * outgoing events are cancelable.
       */
      notCancelable: Boolean,
      /**
       * @option
       * Dispatches outgoing events with `composed: false`. By default
       * outgoing events cross shadow DOM boundaries.
       */
      notComposed: Boolean,
      /**
       * @option
       * CSS selector for a `<form>` whose serialized fields are
       * merged into the dispatched event's `detail` (or applied to the
       * target as attributes when `mutate-target` is set).
       */
      formRef: String,
      /**
       * @option
       * Switches the element's behavior from "dispatch an event on the
       * target" to "set attributes on the target". The attributes are
       * sourced from `attr-*` attributes on this element plus any
       * referenced form's serialized fields.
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
      const proxy = document.createElement("button");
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
