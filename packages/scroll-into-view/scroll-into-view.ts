import { ListenableElement } from "@excom-dev/listenable-element";
import { Nucleus } from "@excom-dev/nucleus";
import { scrollElementIntoView } from "@excom-dev/uikit-scroller";
import { selectOne } from "@excom-dev/uikit-utils";
import { isNumber } from "@excom-dev/uikit-utils";

/**
 * Scrolls an element into view, based on configuration. By default it scrolls
 * itself into view when connected to the DOM; combine with the inherited
 * `listen-for` attribute to scroll on clicks, custom events, etc.
 *
 * @summary Scrolls an element into view on load or in response to an event.
 *
 * @example
 * <!-- Jump to a section on click -->
 * <scroll-into-view target-ref="#pricing" listen-for="click">
 *   See pricing
 * </scroll-into-view>
 */
export const ScrollIntoView = Nucleus.compose([
  ListenableElement,
  Nucleus({
    tag: "scroll-into-view",
    props: {
      /**
       * @option
       * CSS selector of element to scroll to. Defaults to self.
       */
      targetRef: String,
      /**
       * @option
       * Two tokens `<inline> <block>` (x and y, respectively) controlling how the target aligns
       * inside the scrollport. Each token is `start`, `center`, `end`,
       * `nearest`, or `none` (skip alignment on that axis). Defaults to
       * `nearest start`.
       */
      scrollAlign: {
        type: DOMTokenList,
        isValid: (value: string[]) =>
          value.length <= 2 &&
          value.every((v) =>
            ["start", "center", "end", "nearest", "none"].includes(v)
          ),
        defaultValue: () => ["nearest", "start"],
      },
      /**
       * @option
       * Two pixel offsets `<x> <y>` applied after alignment. Defaults to `0 0`.
       * For instance: useful for leaving room for a sticky header or sidebar.
       */
      scrollOffset: { type: DOMTokenList, defaultValue: () => ["0", "0"] },
      /**
       * @option
       * Scroll animation: `auto`, `smooth`, or `instant`. Defaults to
       * `auto`.
       */
      scrollBehavior: { type: String, defaultValue: () => "auto" },
      /**
       * @option
       * Only scroll if the target isn't already fully visible.
       */
      ifNeeded: Boolean,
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
      requestAnimationFrame(() => {
        // wait until after next paint to scroll
        setTimeout(() => {
          const scrollInline = element.scrollAlign[0];
          const scrollBlock = element.scrollAlign[1];
          const offsetX = Number(element.scrollOffset[0]);
          const offsetY = Number(element.scrollOffset[1]);
          scrollElementIntoView(target, {
            block:
              scrollBlock && scrollBlock !== "none"
                ? (scrollBlock as ScrollLogicalPosition)
                : undefined,
            inline:
              scrollInline && scrollInline !== "none"
                ? (scrollInline as ScrollLogicalPosition)
                : undefined,
            offsetInline: isNumber(offsetX) ? offsetX : undefined,
            offsetBlock: isNumber(offsetY) ? offsetY : undefined,
            behavior: element.scrollBehavior as ScrollBehavior,
            onlyIfNeeded: element.ifNeeded,
          });
        }, 0);
      });
    },
  })
  .onConnected(
    ({ listenFor, listenForLifecycle, isMoving }) =>
      !isMoving &&
      !listenFor?.length &&
      !listenForLifecycle?.length && {
        handleEvent: ["connected"],
      }
  );
