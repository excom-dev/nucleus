import { Nucleus } from "../../nucleus";

export const DataTableFilter = Nucleus({
  tag: "data-table-filter",
  props: {
    targetRef: "string",
    dataTable: "element",
    value: "string",
    caseSensitive: "boolean",
  },
})
// Disassociated lifecycles from element, because it
// unexplainably throws a circular type reference error
// This is caused by the .onPropChanged("targetRef") hook
DataTableFilter
  .onEvent("input", ({ currentTarget }) => ({
    value:
      (
        currentTarget.querySelector(
          'input:not([type="checkbox"])'
        ) as HTMLInputElement
      )?.value ?? "",
    caseSensitive:
      (
        currentTarget.querySelector(
          'input[type="checkbox"]'
        ) as HTMLInputElement
      )?.checked ?? false,
  }))
  .onPropChanged("targetRef", ({ targetRef }) => ({
    dataTable: targetRef
      ? (document.querySelector(targetRef) as HTMLElement)
      : undefined,
  }))
  // TODO called unnecessarily when the component is connected?
  .onPropChanged(["value", "caseSensitive"], ({ value, caseSensitive }) => ({
    dataTable: {
      emit: [
        "data-table-filter",
        {
          detail: {
            value: value,
            caseSensitive: caseSensitive,
          },
          bubbles: false,
          composed: true,
          cancelable: true,
        },
      ],
    },
  }));

//   .onPropChanged(
//     ["value", "caseSensitive", "targetRef"],
//     ({ value, caseSensitive, targetRef }) => {
//       const table = document.querySelector(targetRef) as HTMLElement;
//       if (table) {
//         return {
//           publish: [
//             table,
//             "data-table-filter",
//             {
//               detail: {
//                 value: value,
//                 caseSensitive: caseSensitive,
//               },
//               bubbles: false,
//               composed: true,
//               cancelable: true,
//             },
//           ],
//         };
//       }
//     }
//   );

/*
  Proposed rule:
    - Dom events should only be emitted for user actions
    - Programattic actions should be handled through event bus (or props?), which has dom-ready queue
  */
