export interface State {
  id: string;
  url: string;
  isInitial: boolean;
  scrollX: number;
  scrollY: number;
}

export interface RouteData {
  previous: State | null;
  active: State;
  next: State | null;
  all: State[];
  params: Record<string, string> | null;
  match: Array<any> | null;
  move: Router["moveData"]["move"];
  event: Router["moveData"]["event"];
  route: Route;
}

export interface RouteOpts {
  matchNested?: boolean;
}

export type RouteHandler = (data: RouteData) => void;

export interface Route {
  key: string | RegExp;
  regex: RegExp;
  paramNames: string[];
  handler: RouteHandler;
  opts: RouteOpts;
}

/**
 * Router
 */
export class Router {
  protected routes: Route[] = [];
  protected chronologicalStates: State[] = [buildState({ isInitial: true })];
  protected moveData: {
    move: null | "new" | "back" | "forward";
    event?: PopStateEvent;
  } = {
    move: null,
  };
  protected lastPopStateId: string | null = null;
  private handlePopState: (e: PopStateEvent) => void;

  constructor() {
    this.routes = [];
    this.handlePopState = (e: PopStateEvent) => {
      if (this.lastPopStateId) {
        const lastPopStateIndex = this.getStateIndex(this.lastPopStateId);
        const currentStateIndex = this.getStateIndex(history.state?.id);
        if (lastPopStateIndex < currentStateIndex) {
          this.moveData = {
            move: "forward",
            event: e,
          };
        } else if (lastPopStateIndex > currentStateIndex) {
          this.moveData = {
            move: "back",
            event: e,
          };
        }
      } else {
        this.moveData = {
          move: "back",
          event: e,
        };
      }
      // history state id
      // will default to initial state id if no recognized id is present
      this.lastPopStateId = this.getActiveState(
        this.getStateIndex(history.state?.id)
      ).id;
      this.locationChanged();
    };
    window.addEventListener("popstate", this.handlePopState);
  }

  public destroy() {
    window.removeEventListener("popstate", this.handlePopState);
  }

  public pushState(url: string, title: string = document.title) {
    this.beforePushState();
    const state = buildState({ url });
    this.chronologicalStates.push(state);
    this.moveData = {
      move: "new",
      event: undefined,
    };
    history.pushState({ id: state.id }, title, url);

    this.locationChanged();
  }
  public replaceState(url: string, title: string = document.title) {
    history.replaceState(history.state, title, url);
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
      this.replaceState(pathname.slice(0, pathname.length - 1) + search + hash);
    } else {
      const activeStateIndex = this.getStateIndex(history.state?.id);
      const previous = this.getPreviousState(activeStateIndex);
      const active = this.getActiveState(activeStateIndex);
      const next = this.getNextState(activeStateIndex);
      routes.forEach((route) => {
        const { match, params } = this.matchRoute(pathname, route);
        const data: RouteData = {
          previous,
          active,
          next,
          all: this.chronologicalStates,
          params,
          match,
          move: this.moveData.move,
          event: this.moveData.event,
          route,
        };
        route.handler(data);
      });
    }
  }

  public on(key: string | RegExp, handler: RouteHandler, opts = {}) {
    let routeObj;
    if (
      key &&
      handler &&
      !this.routes.some((r) => r.key === key && r.handler === handler)
    ) {
      routeObj = buildRoute(key, handler, opts);
      this.routes.push(routeObj);
      // immediately call handler so it gets current info
      this.locationChanged([routeObj]);
    }

    return routeObj;
  }

  public off(key: string | RegExp, handler: RouteHandler) {
    this.routes = this.routes.filter(
      (r) => !(r.key === key && r.handler === handler)
    );

    return null;
  }

  public matchRoute(pathname: string, route: Route) {
    const { regex, paramNames } = route;
    const match = pathname.match(regex);
    return {
      match,
      params:
        match && match.length > 0
          ? this.collectRouteParams(match, paramNames)
          : null,
    };
  }

  private beforePushState() {
    const index = this.getStateIndex(history.state?.id);
    const currentState = this.getActiveState(index);
    currentState.scrollY = window.scrollY;
    currentState.scrollX = window.scrollX;
    // if there were any states after the current one, remove them (e.g. went back, then click on new state)
    this.chronologicalStates = this.chronologicalStates.slice(0, index + 1);
    this.lastPopStateId = null;
  }

  private getStateIndex(id) {
    if (!id) return 0;
    else {
      const foundIndex = this.chronologicalStates.findIndex((s) => s.id === id);
      return foundIndex > -1 ? foundIndex : 0;
    }
  }

  private getPreviousState(activeStateIndex) {
    if (activeStateIndex < 1) return null;
    else return this.chronologicalStates[activeStateIndex - 1];
  }

  private getActiveState(activeStateIndex) {
    return this.chronologicalStates[activeStateIndex]!;
  }

  private getNextState(activeStateIndex) {
    if (activeStateIndex >= this.chronologicalStates.length - 1) return null;
    else return this.chronologicalStates[activeStateIndex + 1];
  }

  private shouldStripSlash(pathname) {
    return (
      pathname !== "/" &&
      pathname?.endsWith?.("/") &&
      // if no trailing-slash routes exactly match current path
      !this.routes.find((route) => {
        const { match } = this.matchRoute(pathname, route);
        return (
          match?.[0] &&
          typeof route.key === "string" &&
          !route.key?.endsWith?.("/")
        );
      })
    );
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

function buildRoute(
  key: string | RegExp,
  handler: RouteHandler,
  opts: RouteOpts = {}
) {
  let regex: RegExp;
  const paramNames: string[] = [];
  if (typeof key === "string") {
    const expression = key
      .replace(/([:*])(\w+)/g, (full, dots, name) => {
        paramNames.push(name);
        return "([^/]+)";
      })
      .replace(/\*/g, "(?:.*)");
    const endOfPath = opts.matchNested ? "/" : "$";
    regex = new RegExp(`^${expression}${endOfPath}`);
  } else if (key instanceof RegExp) {
    regex = key;
  } else {
    throw new Error("Invalid route key type. Must be string or RegExp.");
  }
  return {
    key,
    regex,
    paramNames,
    handler,
    opts,
  };
}

const randomUUID = () =>
  crypto.randomUUID
    ? crypto.randomUUID()
    : Math.random().toString(36).substring(2, 10);

function buildState(merge: Partial<State> = {}) {
  return {
    id: randomUUID(),
    url: merge.url || getUrl(),
    scrollY: window.scrollY ?? 0,
    scrollX: window.scrollX ?? 0,
    isInitial: merge?.isInitial ?? false,
  };
}

function getUrl() {
  return location.pathname + location.search + location.hash;
}
