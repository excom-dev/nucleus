// Forked from https://raw.githubusercontent.com/BusinessDuck/html5-history-router/master/src/router.ts
import { CommonLogger } from "../../common";
const log = (message: string) => {
  CommonLogger.error(
    `%c[Router]%c ${message}`,
    "color: rgb(255, 105, 100);",
    "color: inherit"
  );
};

export interface RouterOptions {
  debug?: boolean;
}

export interface RouterState {
  reverted?: boolean;
}

export type RouteHandler<T extends RouterState = RouterState> = (
  path: string,
  state?: T,
  params?: Record<string, unknown>,
  applied?: boolean
) => void;

export type RouteOpts = {
  matchNested?: boolean;
};

export interface StateParams {
  pathname: string;
  search?: string;
  hash?: string;
  state: RouterState;
}

export interface StateMeta {
  applied?: boolean;
  back?: boolean;
}

type Routes = Array<{
  route: string | RegExp;
  handler: RouteHandler;
  opts: RouteOpts;
}>;

/**
 * Router
 */
export class Router {
  protected routes: Routes = [];
  protected options: RouterOptions;
  protected prevPath: string | null;
  protected prevSearch?: string | null;
  protected prevHash?: string | null;
  protected prevState: RouterState | null;
  private _runRoutes: (routes?: Routes) => void;
  private _popStateListener: () => void;

  /**
   * Creates an instance of Router.
   */
  constructor(options?: RouterOptions) {
    this.routes = [];
    this.options = Object.assign(
      {
        debug: false,
      },
      options
    );
    this._runRoutes = (routes = this.routes) =>
      this.onLocationChange({ applied: false }, routes);
    this._popStateListener = () =>
      this.onLocationChange({ applied: false, back: true });
    window.addEventListener("popstate", this._popStateListener);
  }

  /**
   * Dispose router
   */
  public dispose() {
    this.prevPath = null;
    this.prevSearch = null;
    this.prevHash = null;
    this.prevState = null;
    window.removeEventListener("popstate", this._popStateListener);
  }

  /**
   * Push route state to history stack
   */
  public pushState<T extends RouterState = RouterState>(
    url = "/",
    state: T = {} as T
  ) {
    if (url !== location.pathname) {
      history.pushState(
        {
          ...state,
          previous: buildState(),
        },
        document.title,
        url
      );
    }

    return this.onLocationChange({ applied: false });
  }

  /**
   * Pop state from history stack
   */
  public popState() {
    history.back();
  }

  /**
   * Attach route with handler
   */
  public on(route: string | RegExp, handler: RouteHandler, opts = {}) {
    if (
      route &&
      handler &&
      !this.routes.some((r) => r.route === route && r.handler === handler)
    ) {
      const routeObj = {
        route,
        handler,
        opts,
      };
      this.routes.push(routeObj);
      this._runRoutes([routeObj]);
    }

    return this;
  }

  /**
   * Detach route handler
   */
  public off(route: string | RegExp, handler: RouteHandler) {
    this.routes = this.routes.filter(
      (r) => !(r.route === route && r.handler === handler)
    );

    return this;
  }

  /**
   *  Default route fallback
   */
  public default(handler: RouteHandler) {
    this.routes.push({
      route: "/",
      handler,
      opts: {
        matchNested: true,
      },
    });

    return this;
  }

  /**
   * Location change callback
   */
  private onLocationChange(
    { applied, back = false }: StateMeta,
    routes = this.routes
  ) {
    const path = decodeURI(location.pathname);
    const search = location.search;
    const hash = location.hash;

    if (this.options.debug) {
      log(`pushChange, ${path}`);
    }

    if (this.shouldStripSlash(path)) {
      history.replaceState(
        history.state,
        document.title,
        path.slice(0, path.length - 1) + search + hash
      );
    } else {
      routes.forEach((routeObj) => {
        const { match, params } = this.matchRoute(path, routeObj);
        routeObj.handler.call(null, {
          path,
          state: {
            ...history.state,
            current: buildState({ scrollY: 0, scrollX: 0 }),
          },
          params,
          applied,
          match,
          back,
        });
      });
    }
  }

  /**
   * Parse route by regexp or route mask
   */
  private matchRoute(pathname, routeObj) {
    const { route, opts } = routeObj;
    const paramNames: string[] = [];
    let regexp: RegExp;

    if (route instanceof RegExp) {
      regexp = route;
    } else {
      const expression = route
        .replace(/([:*])(\w+)/g, (full, dots, name) => {
          paramNames.push(name);
          return "([^/]+)";
        })
        .replace(/\*/g, "(?:.*)");
      const endOfPath = opts.matchNested ? "/" : "$";
      regexp = new RegExp(`^${expression}${endOfPath}`);
    }
    const match = pathname.match(regexp);
    return {
      match,
      params: match
        ? match?.length > 0
          ? this.collectRouteParams(match, paramNames)
          : []
        : null,
    };
  }

  /**
   * Collect route params from matches founded in route path
   */
  private collectRouteParams(match: string[], paramNames: string[]) {
    try {
      return match.slice(1, match.length).reduce((params, value, index) => {
        params[paramNames[index]] = decodeURIComponent(value);

        return params;
      }, {});
    } catch (_) {}
  }

  private shouldStripSlash(pathname) {
    return (
      pathname !== "/" &&
      pathname?.endsWith?.("/") &&
      // if no trailing-slash routes exactly match current path
      !this.routes.find((routeObj) => {
        const { match } = this.matchRoute(pathname, routeObj);
        return (
          match?.[0] &&
          typeof routeObj.route === "string" &&
          // @ts-ignore
          !routeObj.route?.endsWith?.("/")
        );
      })
    );
  }
}

function buildState(merge = {}) {
  const { pathname, search, hash } = location;
  return {
    url: pathname + search + hash,
    pathname,
    search,
    hash,
    scrollY: window.scrollY ?? 0,
    scrollX: window.scrollX ?? 0,
    ...merge,
  };
}
