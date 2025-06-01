// Forked from https://raw.githubusercontent.com/BusinessDuck/html5-history-router/master/src/router.ts
import { LOGGER } from "../../common";
const log = (message: string) => {
  LOGGER.error(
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

export type ResolveHandler = (
  prev: string | null,
  current: string
) => Promise<boolean>;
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

/**
 * Router
 */
export class Router {
  protected routes: Array<{
    route: string | RegExp;
    handler: RouteHandler;
    opts: RouteOpts;
  }> = [];
  protected options: RouterOptions;
  private alwaysFunc: RouteHandler;
  private _resolving: ReturnType<ResolveHandler> | null;
  private _resolver: ResolveHandler;
  protected prevPath: string | null;
  protected prevSearch?: string | null;
  protected prevHash?: string | null;
  protected prevState: RouterState | null;
  private _subscribed: boolean;
  runRoutes: () => void;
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
    this.always(() => null);
    this.runRoutes = () => this._onLocationChange({ applied: false });
    this._popStateListener = () =>
      this._onLocationChange({ applied: false, back: true });
    this._subscribe();
    this.resolve();
    window.addEventListener("DOMContentLoaded", this.runRoutes);
  }

  /**
   * Dispose router
   */
  public dispose() {
    this.prevPath = null;
    this.prevSearch = null;
    this.prevHash = null;
    this.prevState = null;
    this._unsubscribe();
  }

  /**
   * Sync current route with router
   * !NB: Use it after external location or history change
   */
  public applyState() {
    const { pathname, search, hash } = document.location;
    this._saveState({ pathname, search, hash, state: history.state });
    return this._onLocationChange({ applied: true });
  }

  /**
   * Push route state to history stack
   */
  public pushState<T extends RouterState = RouterState>(
    url = "/",
    state: T = {} as T
  ) {
    const { pathname, search, hash } = location;
    if (!state.reverted) {
      this._saveState({ pathname, search, hash, state: history.state });
    }
    if (history.state?.prevScrollY?.[1]) {
      history.state.prevScrollY[1] = window.scrollY;
    }
    if (url !== location.pathname) {
      history.pushState(
        {
          ...state,
          prevUrl: [history.state?.prevUrl?.[1], pathname + search + hash],
          prevScrollY: [
            history.state?.prevScrollY?.[1] ?? 0,
            window.scrollY ?? 0,
          ],
        },
        document.title,
        url
      );
    } else {
      history.replaceState(
        {
          ...state,
          prevUrl: [history.state?.prevUrl?.[1], pathname + search + hash],
          prevScrollY: [
            history.state?.prevScrollY?.[1] ?? 0,
            window.scrollY ?? 0,
          ],
        },
        document.title,
        url
      );
    }

    if (this._resolving) {
      return Promise.resolve(false);
    }

    return this._onLocationChange({ applied: false });
  }

  /**
   * Pop state from history stack
   */
  public popState() {
    history.back();
  }

  /**
   * Replace current url to new with state
   */
  public replaceState<T extends RouterState = RouterState>(
    url = "/",
    state = {} as T
  ) {
    history.replaceState(
      {
        ...state,
        prevScrollY: [
          history.state?.prevScrollY?.[1] ?? 0,
          window.scrollY ?? 0,
        ],
      },
      document.title,
      url
    );

    return this._onLocationChange({ applied: false });
  }

  /**
   * Resolve route
   */
  public resolve(handler: ResolveHandler = () => Promise.resolve(true)) {
    this._resolver = handler;

    return this;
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
      this.routes.push({
        route,
        handler,
        opts,
      });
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
   * Every route change callback
   */
  public always(func: RouteHandler) {
    this.alwaysFunc = func;

    return this;
  }

  /**
   * Parse route by regexp or route mask
   */
  _matchRoute(pathname, routeObj) {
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
      const endOfPath = opts.matchNested ? "" : "(?:/$|$)";
      regexp = new RegExp(`^${expression}${endOfPath}`);
    }
    const match = pathname.match(regexp);
    return {
      match,
      params: match
        ? match?.length > 0
          ? this._collectRouteParams(match, paramNames)
          : []
        : null,
    };
  }

  /**
   * Collect route params from matches founded in route path
   */
  private _collectRouteParams(match: string[], paramNames: string[]) {
    try {
      return match.slice(1, match.length).reduce((params, value, index) => {
        params[paramNames[index]] = decodeURIComponent(value);

        return params;
      }, {});
    } catch (_) {}
  }

  /**
   * Location change callback
   */
  private _onLocationChange({ applied, back = false }: StateMeta) {
    // Resolve already in progress
    if (this._resolving) {
      return this._resolving;
    }

    const path = decodeURI(location.pathname);
    const search = location.search;
    const hash = location.hash;

    if (this.options.debug) {
      log(`pushChange, ${path}`);
    }

    this._resolving = this._resolver(this.prevPath, path).then((result) => {
      if (result) {
        this._resolving = null;
        return this._resolveLocation(
          { pathname: path, search, hash, state: history.state },
          { applied: !!applied, back }
        );
      } else {
        return this._revertState().then(() => {
          this._resolving = null;
          return result;
        });
      }
    });

    return this._resolving;
  }

  /**
   * Revert state to previous saved
   */
  private _revertState() {
    // First loaded state
    if (!this.prevPath) {
      this.popState();
      return Promise.resolve(true);
    }

    // remove forward button
    return this.pushState<RouterState>(this.prevPath, {
      ...this.prevState,
      reverted: true,
    });
  }

  /**
   * Resolve location
   */
  private _resolveLocation(
    { pathname, search, hash, state }: StateParams,
    { applied = false, back = false }: StateMeta
  ) {
    this._handleRoutes({ pathname, search, hash, state }, { applied, back });
    this._saveState({ pathname, search, hash, state });
    this.alwaysFunc(pathname);

    return Promise.resolve(true);
  }

  /**
   * Apply routes handler to current route
   */
  private _handleRoutes(
    { pathname, search, hash, state }: StateParams,
    { applied = false, back = false }: StateMeta
  ) {
    const shouldStripSlash =
      pathname !== "/" &&
      pathname?.endsWith?.("/") &&
      // if no trailing-slash routes exactly match current path
      !this.routes.find((routeObj) => {
        const { match } = this._matchRoute(pathname, routeObj);
        return (
          match?.[0] &&
          typeof routeObj.route === "string" &&
          // @ts-ignore
          !routeObj.route?.endsWith?.("/")
        )
      });
    if (shouldStripSlash) {
      // remove trailing slash from current url
      history.replaceState(
        history.state,
        document.title,
        pathname.slice(0, pathname.length - 1) + search + hash
      );
    } else {
      this.routes.forEach((routeObj) => {
        const { match, params } = this._matchRoute(pathname, routeObj);
        console.log("MATCHES?", routeObj.route, pathname, !!match, params, routeObj.opts);
        routeObj.handler.call(null, {
          path: pathname,
          state,
          params,
          applied,
          match,
          back,
        });
      });
      // need to call transition render after all routes are handled...
      // need to provide params on spa-router element
    }
  }

  /**
   * Subscribe browser events
   */
  private _subscribe() {
    if (!this._subscribed) {
      window.addEventListener("popstate", this._popStateListener);
      this._subscribed = true;
    }
  }

  /**
   * Unsubscribe browser popstate
   */
  private _unsubscribe() {
    if (this._subscribed) {
      window.removeEventListener("popstate", this._popStateListener);
      this._subscribed = false;
    }
  }

  /**
   * Save last handled state of route
   */
  private _saveState({ pathname, search, hash, state }: StateParams) {
    this.prevPath = pathname;
    this.prevSearch = search;
    this.prevHash = hash;
    this.prevState = state;
  }
}
