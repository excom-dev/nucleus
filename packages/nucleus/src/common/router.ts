import hashObject from "object-hash";

export interface State {
  id: string;
  url: string;
  title?: string;
  isInitial?: boolean;
  scrollX?: number;
  scrollY?: number;
  transitionTypes?: string[];
}

export interface ChangeStateOptions {
  url: string;
  transitionTypes?: string[];
  title?: string;
  scrollY?: number;
  scrollX?: number;
}

export interface RouteData {
  previous: State | null;
  active: State;
  next: State | null;
  all: State[];
  params: Record<string, string> | null;
  match: Array<any> | null;
  move: Router["currentTempData"]["move"];
  event: Router["currentTempData"]["event"];
  route: Route;
}

export interface RouteOpts {
  matchNested?: boolean;
}

export type RouteHandler = (data: RouteData) => void;

export class Route {
  key: string | RegExp;
  regex: RegExp;
  paramNames: string[];
  handler: RouteHandler;
  opts: RouteOpts;
  constructor(
    key: string | RegExp,
    handler: RouteHandler,
    opts: RouteOpts = {}
  ) {
    if (!key || !handler) throw new Error("Invalid route or handler");
    this.key = key;
    this.handler = handler;
    this.opts = opts;
    this.paramNames = [];
    if (typeof key === "string") {
      const expression = key
        .replace(/([:*])(\w+)/g, (full, dots, name) => {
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
export class Router {
  protected MAX_STATES = 50;
  protected routes: Route[] = [];
  protected states: State[];
  protected currentTempData: {
    move: null | "push" | "replace" | "back" | "forward";
    event?: {
      hasUAVisualTransition: boolean;
    };
  };
  protected currentStateId: string | null;
  private handlePopState: (e: PopStateEvent) => void;

  constructor() {
    const sessionData = this.getSessionData();
    this.states = sessionData.states;
    this.currentTempData = sessionData.currentTempData;
    this.currentStateId = sessionData.currentStateId;
    this.routes = [];
    this.handlePopState = (e: PopStateEvent) => {
      if (this.currentStateId) {
        const lastPopStateIndex = this.getStateIndex(this.currentStateId);
        const currentStateIndex = this.getStateIndex(history.state?.id);
        if (lastPopStateIndex < currentStateIndex) {
          this.setSessionData({
            currentTempData: {
              move: "forward",
              event: {
                hasUAVisualTransition: e.hasUAVisualTransition,
              },
            },
          });
        } else if (lastPopStateIndex > currentStateIndex) {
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

  public pushState(changeStateOptions: ChangeStateOptions) {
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
  public replaceState(changeStateOptions: ChangeStateOptions) {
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
  public back() {
    history.back();
  }
  public forward() {
    history.forward();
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
        const data: RouteData = {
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

  public on(route: Route) {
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

  public off(route: Route) {
    this.routes = this.routes.filter((r) => r !== route);

    return null;
  }

  private beforePushState() {
    const index = this.getStateIndex(history.state?.id);
    const currentState = this.getActiveState(index);
    currentState.scrollY = window.scrollY;
    currentState.scrollX = window.scrollX;
    // if there were any states after the current one, remove them (e.g. went back, then click on new state)
    this.setSessionData({
      states: this.states.slice(0, index + 1),
    });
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
    states?: State[];
    currentStateId?: string | null;
    currentTempData?: {
      move: null | "push" | "replace" | "back" | "forward";
      event?: {
        hasUAVisualTransition: boolean;
      };
    };
  }) {
    this.states = (states ?? this.states).slice(0, this.MAX_STATES);
    this.currentStateId = currentStateId ?? this.currentStateId;
    this.currentTempData = currentTempData ?? this.currentTempData;
    sessionStorage.setItem(
      "router-data",
      JSON.stringify({
        states: this.states,
        currentStateId: this.currentStateId,
        currentTempData: this.currentTempData,
      })
    );
  }
  private getSessionData() {
    return (
      JSON.parse(sessionStorage.getItem("router-data") || "null") || {
        states: [buildState({ isInitial: true })],
        currentStateId: null,
        currentTempData: {
          move: null,
        },
      }
    );
  }
}

function buildState(obj: Partial<State> = {}): State {
  const newState: Partial<State> = Object.assign(
    {},
    { url: obj.url ?? getUrl() },
    obj.title && { title: obj.title },
    obj.scrollY && { scrollY: obj.scrollY },
    obj.scrollX && { scrollX: obj.scrollX },
    obj.isInitial && { isInitial: obj.isInitial },
    obj.transitionTypes && { transitionTypes: obj.transitionTypes }
  );
  newState.id = hashObject(newState);
  return newState as State;
}

function getUrl() {
  return location.pathname + location.search + location.hash;
}

export const router = new Router();
