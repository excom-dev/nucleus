import { Nucleus } from "@excom-dev/nucleus";

export const PresentElement = Nucleus({
  tag: "present-element",
  props: {
    // options
    targetRef: String,
    ignoreAttrs: DOMTokenList,
    showProperties: DOMTokenList,
    // state
    targetElement: HTMLElement,
    targetFindingObserver: MutationObserver,
    targetChangeObserver: MutationObserver,
  },
})
  .defineMethods({
    // @ts-ignore TODO defineMethods
    findTargetElement: ({ targetRef, setTargetElement }) => {
      if (!targetRef) return;
      const targetElement = document.querySelector(targetRef);
      if (targetElement) {
        return {
          targetElement,
        };
      } else {
        // create mutation observer and watch for target element
        const targetFindingObserver = new MutationObserver((mutations) => {
          mutations.forEach((mutation) => {
            if (
              mutation.target instanceof Element &&
              mutation.target.matches(targetRef)
            ) {
              setTargetElement(mutation.target);
            }
          });
        });
        targetFindingObserver.observe(document.body, {
          childList: true,
          subtree: true,
        });
        return {
          targetFindingObserver,
        };
      }
    },
    setTargetElement: ({ targetFindingObserver }, targetElement) => {
      targetFindingObserver?.disconnect();
      return {
        targetElement,
        targetFindingObserver: null,
      };
    },
    renderTarget: ({ targetElement, showProperties, ignoreAttrs }) => {
      if (!targetElement) return;
      const json = showProperties?.length
        ? JSON.stringify(
            showProperties.reduce((acc, prop) => {
              acc[prop] = targetElement[prop];
              return acc;
            }, {})
          )
        : "";
      return {
        innerHTML: `&lt;<code class="d-tag">${targetElement.localName}</code>${[
          ...targetElement.attributes,
        ]
          .filter((attr) => !ignoreAttrs?.includes(attr.name))
          .toSorted((a, b) => a.name.localeCompare(b.name))
          .map(
            (attr) =>
              `<code class="d-attr-set"><code class="d-attr-key"> ${attr.name}</code>${
                attr.value
                  ? `=<code class="d-attr-value">"${attr.value}"</code>`
                  : ""
              }</code>`
          )
          .join("")}&gt;${
          targetElement.innerHTML.length > 0 ? "..." : ""
        }&lt;/<code class="d-tag">${targetElement.localName}</code>&gt;
      ${json ? `\n<code class="d-json">${json}</code>` : ""}`,
      };
    },
  })
  .onPropChanged("targetRef", ({ targetFindingObserver }, previous) => {
    if (previous.targetRef && targetFindingObserver) {
      targetFindingObserver.disconnect();
      return {
        targetFindingObserver: null,
      };
    }
  })
  .onPropSet("targetRef", () => ({
    findTargetElement: [],
  }))
  .onPropChanged(
    "targetElement",
    ({ targetElement, renderTarget, targetChangeObserver }, previous) => {
      if (previous.targetElement && targetChangeObserver) {
        targetChangeObserver.disconnect();
        return {
          targetChangeObserver: null,
        };
      }
      if (targetElement) {
        renderTarget();
        const targetChangeObserver = new MutationObserver(() => {
          renderTarget();
        });
        targetChangeObserver.observe(targetElement, {
          attributes: true,
        });
        return {
          targetChangeObserver,
        };
      }
    }
  )
  .onDisconnected(
    ({ isMoving, targetChangeObserver, targetFindingObserver }) => {
      if (isMoving) return;
      targetChangeObserver?.disconnect();
      targetFindingObserver?.disconnect();
      return {
        targetElement: null,
        targetChangeObserver: null,
        targetFindingObserver: null,
      };
    }
  )
  .onConnected(({ isMoving, wasMounted, findTargetElement }) => {
    if (isMoving || !wasMounted) return;
    findTargetElement();
  });
