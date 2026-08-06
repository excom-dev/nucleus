import { ConstructorType, Nucleus } from "@excom-dev/nucleus";
import { RenderableElement } from "@excom-dev/renderable-element";
import { RoutableElement } from "@excom-dev/routable-element";
import { UIKitRouteData } from "@excom-dev/uikit-router";
import { deepCompare } from "@excom-dev/uikit-utils";

/**
 * One screen of a single-page app. Matches `route-href` / `route-regex`, then renders its `<template>` while active and unrenders on the way out. Place inside `<spa-manager>` for view transitions and coordinated scroll.
 *
 * @summary Declarative SPA screen — URL match → render.
 *
 * @example
 * <spa-manager>
 *   <spa-route route-href="/">
 *     <template><home-page></home-page></template>
 *   </spa-route>
 *   <spa-route route-href="/users/:id">
 *     <template><user-page></user-page></template>
 *   </spa-route>
 * </spa-manager>
 *
 * @example
 * <!-- 404 fallback: only activates if no preceding sibling matched -->
 * <spa-manager>
 *   <spa-route route-href="/known"><template>Known</template></spa-route>
 *   <spa-route route-regex=".*" is-fallback>
 *     <template>Not found</template>
 *   </spa-route>
 * </spa-manager>
 *
 * @fires spa-route-reprovision - Cancelable. Same route stayed active but
 *   params changed (`same-route="reuse"`). `event.detail` is a thunk that
 *   updates route data and resolves the ready promise. `<spa-manager>`
 *   batches this into the View Transition like render/unrender.
 *
 * @default-action spa-route-reprovision - Invokes `event.detail()` to apply
 *   the new provision.
 *
 * @child template - Screen content. Cloned (or reused with `persist-content`) on activation.
 */
export const SpaRoute = Nucleus.compose([
  RenderableElement,
  RoutableElement,
  Nucleus({
    tag: "spa-route",
    events: {
      ["spa-route-reprovision"]: {},
    },
    props: {
      /**
       * @option
       * When this route matches while already active, `reuse` keeps the
       * rendered tree and updates route data; `refresh` tears down and
       * re-renders. Use `refresh` for param-driven screens (e.g.
       * `/users/:id` → `/users/2`); `reuse` when only route data should
       * change (e.g. `/logs/:view`). Pair with `scroll-set-disabled` to
       * leave the viewport untouched.
       * @values reuse | refresh
       * @default reuse
       */
      sameRoute: {
        type: String,
        defaultValue: () => "reuse",
      },
      /**
       * @option
       * Opt this route out of the parent `<spa-manager>` View Transition. Still renders/unrenders — just without the cross-fade.
       */
      noTransition: Boolean,
      /**
       * @option
       * `window.scrollTo` behavior when this route applies a scroll reset /
       * restore.
       * @default instant
       * @values auto | instant | smooth
       */
      scrollResetBehavior: String,
      /**
       * @option
       * Navigation moves that reset scroll X to `0`. Moves omitted here
       * restore the saved X for that history entry instead.
       * @values push | replace | back | forward
       * @default push replace
       */
      scrollResetX: {
        type: DOMTokenList,
        defaultValue: () => ["push", "replace"],
      },
      /**
       * @option
       * Navigation moves that reset scroll Y to `0`. Moves omitted here
       * restore the saved Y for that history entry instead.
       * @values push | replace | back | forward
       * @default push replace
       */
      scrollResetY: {
        type: DOMTokenList,
        defaultValue: () => ["push", "replace"],
      },
      /**
       * @option
       * Disable all scroll reset / restore for this route.
       */
      scrollSetDisabled: Boolean,
      /**
       * @option
       * Only activate when this route matches *and* no earlier sibling `<spa-route>` is already active. Pair with a permissive `route-regex` (e.g. `.*`) for 404 catch-alls.
       */
      isFallback: Boolean,
      /**
       * @state
       * Set briefly while navigating away. Style outgoing screens / card-expansion exits with `spa-route[was-active]`.
       */
      wasActive: Boolean,
      /**
       * Active route payload for this activation (`null` when inactive). Not reflected as an attribute.
       */
      data: Object as unknown as ConstructorType<UIKitRouteData>,
      // private
      routeParams: Object as unknown as ConstructorType<
        UIKitRouteData["params"]
      >,
    },
  }),
])
  .defineMethods({
    setScroll: (element) => {
      // Read props inside the timeout — ready may resolve before the
      // matching `data` provision effect has been applied.
      setTimeout(() => {
        const {
          data,
          scrollResetX,
          scrollResetY,
          scrollResetBehavior,
          scrollSetDisabled,
        } = element;
        if (!data || scrollSetDisabled) return;
        const move = data?.move as string;
        window.scrollTo({
          top:
            !move || scrollResetY?.includes(move)
              ? 0
              : data.active.scrollY || 0,
          left:
            !move || scrollResetX?.includes(move)
              ? 0
              : data.active.scrollX || 0,
          behavior: (scrollResetBehavior as ScrollBehavior) || "instant",
        });
      }, 0);
    },
    doReprovision: (
      // @ts-ignore TODO defineMethods
      { readyPromiseObject, readyOn, completeReady },
      newProvision: UIKitRouteData
    ) => [
      { returns: readyPromiseObject?.promise },
      { data: newProvision },
      // reuse does not re-render; resolve ready immediately unless
      // `ready-on` is coordinating an external paint signal
      !readyOn && { completeReady: [] },
    ],
    routeChanged: (element, routeData: UIKitRouteData) => {
      const {
        sameRoute,
        isActive,
        data,
        // @ts-ignore
        doReprovision,
        isFallback,
        routeHref,
        routeInstance,
        matchNested,
        scrollResetY,
        scrollResetX,
        scrollResetBehavior,
        noTransition,
      } = element;
      if (!routeInstance) return;
      let willActivate = !!routeData.match;
      if (
        // if isFallback is true, route matched, but there is another route that is active, do not activate
        isFallback &&
        willActivate &&
        element.matches("spa-manager:has(spa-route[is-active]) spa-route")
      ) {
        willActivate = false;
      }
      const provisionChanged = !deepCompare(
        data?.params || {},
        routeData?.params || {}
      );
      // Skip only when activation *and* params are unchanged. Comparing
      // params alone wrongly no-ops activate/deactivate for paramless
      // routes (`{}` vs `null` both coerce to `{}`).
      if (!!isActive === willActivate && !provisionChanged) {
        return false;
      }
      const willStayActive = willActivate && isActive;
      const wasActivated =
        !willActivate || willStayActive
          ? // need to check next.url in the case where window reload happens - history will still be persisted, but router states will not
            routeData.move === "back" && routeData.next?.url
            ? routeInstance.match(routeData.next.url)?.match?.[0]
            : // need to check previous.url in the case where window reload happens - history will still be persisted, but router states will not
              ["forward", "push", "replace"].includes(routeData.move!) &&
                routeData.previous?.url
              ? routeInstance.match(routeData.previous.url)?.match?.[0]
              : false
          : false;
      const newProvision = willActivate
        ? {
            // element options
            routeHref,
            matchNested,
            scrollResetY,
            scrollResetX,
            scrollResetBehavior,
            noTransition,
            // router data
            active: routeData.active,
            event: routeData.event,
            match: routeData.match,
            move: routeData.move,
            next: routeData.next,
            previous: routeData.previous,
            params: routeData.params,
          }
        : null;
      const shouldRefresh = sameRoute === "refresh" && willStayActive;
      return [
        shouldRefresh && {
          isActive: false,
          startTeardown: [],
        },
        {
          isActive: willActivate,
          wasActive: wasActivated,
        },
        willStayActive && !shouldRefresh
          ? {
              startReady: [],
              // lets spa-manager batch a view transition for same-route
              // param changes (reuse path — no full unrender/render)
              emit: [
                "spa-route-reprovision",
                { detail: () => doReprovision(newProvision) },
              ],
            }
          : {
              // activate, deactivate, or refresh — sync provision
              data: newProvision,
            },
      ];
    },
  })
  .onPropSet("readyPromiseObject", ({ readyPromiseObject, setScroll }) =>
    // reject path = aborted mid-flight; scroll only on successful ready
    readyPromiseObject.promise.then(setScroll, () => {})
  )
  .onEventDefault("spa-route-reprovision", (_, { detail }) => {
    detail();
  });
