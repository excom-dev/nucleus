import {
  attributesToObject,
  selectOne,
  dashToCamel,
  attributesToEntries,
  Converter,
  setAttr,
} from "@excom-dev/common";
import { ListenerElementBase } from "@excom-dev/common/element-bases/listener-element-base";
import { formToJson } from "@excom-dev/common/form";
import { Nucleus } from "@excom-dev/nucleus";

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

export const EventTrigger = Nucleus.compose([
  ListenerElementBase,
  Nucleus({
    tag: "event-trigger",
    props: {
      // setting targetRef to a string will cause an event to be dispatched on the element with the matching selector
      // otherwise, the event will emit from self
      // options
      targetRef: String,
      targetRoot: String,
      formRef: String,
      formRoot: String,
      mutateTarget: Boolean,
      triggerEmits: DOMTokenList,
      notBubbles: Boolean,
      notCancelable: Boolean,
      notComposed: Boolean,
    },
  }),
])
  .defineMethods({
    actionHandler: (element) => {
      const target = (
        element.targetRef
          ? selectOne(element.targetRef, {
              root: element.targetRoot || undefined,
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
                root: element.formRoot || undefined,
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
      } else if (element.triggerEmits?.length) {
        const { detail, ...otherFormData }: Record<string, unknown> =
          element.formRef
            ? formToJson(
                selectOne(element.formRef, {
                  root: element.formRoot || undefined,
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
        return element.triggerEmits?.map((eventName) => {
          return {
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
          };
        });
      }
    },
  })
  .onConnected(
    ({ triggerOn, triggerOnLifecycle, handleEvent, isMoving }) =>
      !isMoving &&
      !triggerOn?.length &&
      !triggerOnLifecycle?.length && {
        addListener: ["click", handleEvent],
      }
  );
