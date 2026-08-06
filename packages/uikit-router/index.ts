import { hashObject } from "@excom-dev/hash-object";
import { UIKitLogger } from "@excom-dev/uikit-logger";
import { requestIdleCb } from "@excom-dev/uikit-shims";

export interface UIKitRouteState {
  id: string;
  url: string;
  title?: string;
  isInit?: boolean;
  scrollX?: number;
  scrollY?: number;
  ttypes?: string[];
}

export interface UIKitChangeStateOptions {
  url: string;
  ttypes?: string[];
  title?: string;
  scrollY?: number;
  scrollX?: number;
}

export interface UIKitRouteData {
  previous: UIKitRouteState | null;
  active: UIKitRouteState;
  next: UIKitRouteState | null;
  all: UIKitRouteState[];
  params: Record<string, string> | null;
  match: Array<any> | null;
  move: UIKitRouter["currentTempData"]["move"];
  event: UIKitRouter["currentTempData"]["event"];
  route: UIKitRoute;
}

export interface UIKitRouteOpts {
  matchNested?: boolean;
}

export type UIKitRouteHandler = (data: UIKitRouteData) => void;

export class UIKitRoute {
  key: string | RegExp;
  regex: RegExp;
  paramNames: string[];
  handler: UIKitRouteHandler;
  opts: UIKitRouteOpts;
  constructor(
    key: string | RegExp,
    handler: UIKitRouteHandler,
    opts: UIKitRouteOpts = {}
  ) {
    if (!key || !handler) throw new Error("Invalid route or handler");
    this.key = key;
    this.handler = handler;
    this.opts = opts;
    this.paramNames = [];
    if (typeof key === "string") {
      const expression = key
        .replace(/([:*])(\w+)/g, (_full, _dots, name) => {
          // _full and _dots are unused
          this.paramNames.push(name);
          return "([^/]+)";
        })
        .replace(/\*/g, "(?:.*)");
      const endOfPath = opts.matchNested ? "/" : "$";
      this.regex = new RegExp(`^${expression}${endOfPath}`);
    } else if (key instanceof RegExp) {
      this.regex = key;
    } else {
      throw new Error("Invalid route key type. Must be string or RegExp.");
    }
  }
  public match(pathname: string) {
    const { regex, paramNames } = this;
    const match = pathname.match(regex);
    return {
      match,
      params:
        match && match.length > 0
          ? this.collectRouteParams(match, paramNames)
          : null,
    };
  }
  private collectRouteParams(match: string[], paramNames: string[]) {
    try {
      return match.slice(1, match.length).reduce((params, value, index) => {
        params[paramNames[index]] = decodeURIComponent(value);

        return params;
      }, {});
    } catch (_) {
      return {};
    }
  }
}

/**
 * Router
 */
export class UIKitRouter {
  // If the average data-heavy state is 0.2kb, this is 5mb in sessionStorage
  public DEFAULT_MAX_STATES = 25000;
  public MAX_STATES = 25000;
  protected routes: UIKitRoute[] = [];
  protected states: UIKitRouteState[];
  protected currentTempData: {
    move: null | "push" | "replace" | "back" | "forward";
    event?: {
      hasUAVisualTransition: boolean;
    };
  };
  protected currentStateId: string | null;
  private handlePopState: (e: PopStateEvent) => void;

  constructor() {
    const sessionData = this.getInitSessionData();
    this.states = sessionData.states;
    this.currentTempData = sessionData.currentTempData;
    this.currentStateId = sessionData.currentStateId;
    this.routes = [];
    this.handlePopState = (e: PopStateEvent) => {
      if (this.currentStateId) {
        const lastPopStateIndex = this.getStateIndex(this.currentStateId);
        const currentStateIndex = this.getStateIndex(history.state?.id);
        if (lastPopStateIndex < currentStateIndex) {
          this.setScrollData(this.states[lastPopStateIndex]);
          this.setSessionData({
            currentTempData: {
              move: "forward",
              event: {
                hasUAVisualTransition: e.hasUAVisualTransition,
              },
            },
          });
        } else if (lastPopStateIndex > currentStateIndex) {
          this.setScrollData(this.states[lastPopStateIndex]);
          this.setSessionData({
            currentTempData: {
              move: "back",
              event: {
                hasUAVisualTransition: e.hasUAVisualTransition,
              },
            },
          });
        }
      } else {
        // should we set scroll data here?
        this.setSessionData({
          currentTempData: {
            move: "back",
            event: {
              hasUAVisualTransition: e.hasUAVisualTransition,
            },
          },
        });
      }
      this.setSessionData({
        // looks redundant, but will default to initial state id if no recognized id is present
        currentStateId: this.getActiveState(
          this.getStateIndex(history.state?.id)
        ).id,
      });
      this.locationChanged();
    };
    window.addEventListener("popstate", this.handlePopState);
  }

  public destroy() {
    window.removeEventListener("popstate", this.handlePopState);
  }

  public pushState(changeStateOptions: UIKitChangeStateOptions) {
    this.beforePushState();
    const state = buildState(changeStateOptions);
    this.setSessionData({
      states: [...this.states, state],
      currentStateId: state.id,
      currentTempData: {
        move: "push",
        event: undefined,
      },
    });
    history.pushState(
      { id: state.id },
      changeStateOptions.title ?? document.title,
      changeStateOptions.url
    );
    this.locationChanged();
  }
  public replaceState(changeStateOptions: UIKitChangeStateOptions) {
    this.beforePushState();
    const state = buildState(changeStateOptions);
    this.setSessionData({
      states: [...this.states.slice(0, -1), state],
      currentStateId: state.id,
      currentTempData: {
        move: "replace",
        event: undefined,
      },
    });
    this._replaceState(changeStateOptions.url, changeStateOptions.title);
  }
  private _replaceState(url, title?) {
    history.replaceState(history.state, title ?? document.title, url);
    this.locationChanged();
  }
  public canGoBack() {
    const activeStateIndex = this.getStateIndex(history.state?.id);
    if (activeStateIndex > 0) {
      return true;
    } else {
      const activeState = this.getActiveState(activeStateIndex);
      // in the case where we have no states left
      // (exceeded MAX_STATES, but zero state is not initial, we can still go back, albeit without any metadata)
      return !activeState.isInit;
    }
  }
  public canGoForward() {
    const activeStateIndex = this.getStateIndex(history.state?.id);
    const nextState = this.getNextState(activeStateIndex);
    return !!nextState;
  }
  public back(stateIndex = -1) {
    history.go(stateIndex);
  }
  public forward(stateIndex = 1) {
    history.go(stateIndex);
  }

  private locationChanged(routes = this.routes) {
    const pathname = decodeURI(location.pathname);
    const search = location.search;
    const hash = location.hash;

    if (this.shouldStripSlash(pathname)) {
      // call private method, so we don't track the replaced state
      this._replaceState(
        pathname.slice(0, pathname.length - 1) + search + hash
      );
    } else {
      const activeStateIndex = this.getStateIndex(history.state?.id);
      const previous = this.getPreviousState(activeStateIndex);
      const active = this.getActiveState(activeStateIndex);
      const next = this.getNextState(activeStateIndex);
      routes.forEach((route) => {
        const { match, params } = route.match(pathname);
        const data: UIKitRouteData = {
          previous,
          active,
          next,
          all: this.states,
          params,
          match,
          move: this.currentTempData.move,
          event: this.currentTempData.event,
          route,
        };
        route.handler(data);
      });
    }
  }

  public on(route: UIKitRoute) {
    if (
      !this.routes.some(
        (r) => r.key === route.key && r.handler === route.handler
      )
    ) {
      this.routes.push(route);
      // immediately call handler so it gets current info
      this.locationChanged([route]);
    } else {
      throw new Error("Route already registered");
    }

    return route;
  }

  public off(route: UIKitRoute) {
    this.routes = this.routes.filter((r) => r !== route);

    return null;
  }

  private beforePushState() {
    const index = this.getStateIndex(history.state?.id);
    const currentState = this.getActiveState(index);
    this.setScrollData(currentState);
    // if there were any states after the current one, remove them (e.g. went back, then click on new state)
    this.setSessionData({
      states: this.states.slice(0, index + 1),
    });
  }

  private setScrollData(state: UIKitRouteState) {
    if (window.scrollY) {
      // if not zero, store scrollY
      state.scrollY = window.scrollY;
    }
    if (window.scrollX) {
      // if not zero, store scrollX
      state.scrollX = window.scrollX;
    }
  }

  private getStateIndex(id) {
    if (!id) return 0;
    else {
      // work backwards in case there are two identical states
      const foundState = this.states
        .slice()
        .reverse()
        .find((s) => s.id === id);
      const foundIndex = this.states.findIndex((s) => s === foundState);
      return foundIndex > -1 ? foundIndex : 0;
    }
  }

  private getPreviousState(activeStateIndex) {
    if (activeStateIndex < 1) return null;
    else return this.states[activeStateIndex - 1];
  }

  private getActiveState(activeStateIndex) {
    return this.states[activeStateIndex]!;
  }

  private getNextState(activeStateIndex) {
    if (activeStateIndex >= this.states.length - 1) return null;
    else return this.states[activeStateIndex + 1];
  }

  private shouldStripSlash(pathname) {
    return (
      pathname !== "/" &&
      pathname?.endsWith?.("/") &&
      // if no trailing-slash routes exactly match current path
      !this.routes.find((route) => {
        const { match } = route.match(pathname);
        return (
          match?.[0] &&
          typeof route.key === "string" &&
          !route.key?.endsWith?.("/")
        );
      })
    );
  }
  private setSessionData({
    states,
    currentStateId,
    currentTempData,
  }: {
    states?: UIKitRouteState[];
    currentStateId?: string | null;
    currentTempData?: {
      move: null | "push" | "replace" | "back" | "forward";
      event?: {
        hasUAVisualTransition: boolean;
      };
    };
  }) {
    this.states = (states ?? this.states).slice(-this.MAX_STATES);
    this.currentStateId = currentStateId ?? this.currentStateId;
    this.currentTempData = currentTempData ?? this.currentTempData;
    requestIdleCb(() => {
      // no need to write synchronously
      try {
        sessionStorage.setItem(
          "__spa_router_data__",
          JSON.stringify({
            states: this.states,
            currentStateId: this.currentStateId,
            currentTempData: this.currentTempData,
          })
        );
      } catch (e) {
        UIKitLogger.error("Error setting session data", e);
      }
    }, 0);
  }
  private getInitSessionData() {
    let sessionStorageData;
    try {
      sessionStorageData = JSON.parse(
        sessionStorage.getItem("__spa_router_data__") || "null"
      );
    } catch (e) {
      UIKitLogger.error("Error getting session data", e);
    }
    return (
      // if sessionStorageData is present, use it, else fresh state
      sessionStorageData || {
        states: [buildState({ isInit: true })],
        currentStateId: null,
        currentTempData: {
          move: null,
        },
      }
    );
  }
}

function buildState(obj: Partial<UIKitRouteState> = {}): UIKitRouteState {
  const newState: Partial<UIKitRouteState> = Object.assign(
    {},
    { url: obj.url ?? getUrl() },
    obj.title && { title: obj.title },
    obj.scrollY && { scrollY: obj.scrollY },
    obj.scrollX && { scrollX: obj.scrollX },
    obj.isInit && { isInit: obj.isInit },
    obj.ttypes && obj.ttypes?.length > 0 && { ttypes: obj.ttypes }
  );
  newState.id = hashObject(newState);
  return newState as UIKitRouteState;
}

function getUrl() {
  return location.pathname + location.search + location.hash;
}

export const uikitRouter = new UIKitRouter();
