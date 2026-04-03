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

export const EventHandler = Nucleus.compose([
  ListenableElement,
  Nucleus({
    tag: "event-handler",
    props: {
      // setting targetRef to a string will cause an event to be dispatched on the element with the matching selector
      // otherwise, the event will emit from self.
      // options
      targetRef: String,
      formRef: String,
      mutateTarget: Boolean,
      handlerEmits: DOMTokenList,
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
      } else if (element.handlerEmits?.length) {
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
        return element.handlerEmits?.map((eventName) => {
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
    ({ handlerOn, handlerOnLifecycle, handleEvent, isMoving }) =>
      !isMoving &&
      !handlerOn?.length &&
      !handlerOnLifecycle?.length && {
        addListener: ["click", handleEvent],
      }
  );
