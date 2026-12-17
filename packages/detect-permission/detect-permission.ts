import { KitLogger } from "@excom/kit-logger";
import { ConstructorType, Neutron, TEvent } from "@excom/neutron";

export interface DetectPermissionProvision {
  name: string;
  state: PermissionState;
}

export type DetectPermissionChangedEvent = TEvent & {
  type: "detect-permission-changed";
  detail: DetectPermissionProvision;
};

/** Back to "unread": no facts, no status, no pending query. */
const RESET = {
  permissionState: null,
  isGranted: false,
  isError: false,
  provision: null,
  _status: null,
  _query: null,
};

/**
 * Whether a browser permission is granted, denied or still to be asked —
 * camera, microphone, geolocation, notifications, clipboard. Show an
 * "enable notifications" prompt or hide a button the user has blocked from
 * CSS / Quark; the state follows the browser live. It only reads the
 * permission: no prompt is shown.
 *
 * @summary Live browser permission reflected as `permission-state`.
 *
 * @example
 * <detect-permission permission-name="notifications"></detect-permission>
 * <!-- detect-permission[is-granted] ... -->
 *
 * @fires detect-permission-changed - Dispatched when the user (or browser
 *   settings) changes the permission after it was first read; select on
 *   `permission-state` / `is-granted` for the initial state.
 *   `event.detail` is the `.provision` payload.
 * @type DetectPermissionChangedEvent
 */
export const DetectPermission = Neutron({
  tag: "detect-permission",
  props: {
    // options
    /**
     * @option
     * Permissions API name to watch, e.g. `geolocation`, `notifications`,
     * `camera`, `microphone`, `clipboard-write`. Browsers differ in the
     * names they support; an unsupported one sets `is-error`. Changing it
     * re-queries.
     * @values <permission name>
     */
    permissionName: String,
    // state
    /**
     * @state
     * `granted`, `denied` or `prompt` (not asked yet). Live. Unset until
     * the first read, and after an error.
     * @values granted | denied | prompt
     */
    permissionState: String,
    /**
     * @state
     * Present while `permission-state` is `granted`.
     */
    isGranted: Boolean,
    /**
     * @state
     * The Permissions API is missing, or the query failed (typically an
     * unsupported `permission-name`).
     */
    isError: Boolean,
    /**
     * @provision
     * `{ name, state }`, replaced on the first read and on every change;
     * `null` before it and after an error. Not reflected as an attribute.
     * @type DetectPermissionProvision
     */
    provision:
      Object as unknown as ConstructorType<DetectPermissionProvision | null>,
    // private
    _query: Promise,
    _status: Object as unknown as ConstructorType<PermissionStatus>,
  },
})
  .defineMethods({
    // `change` callback: read the live status so a stale dispatch can't
    // disagree with `state`
    _handleChange: ({ permissionName, _status }) => {
      if (!permissionName || !_status) return;
      const provision: DetectPermissionProvision = {
        name: permissionName,
        state: _status.state,
      };
      return {
        permissionState: provision.state,
        isGranted: provision.state === "granted",
        provision,
        emit: ["detect-permission-changed", { detail: provision }],
      };
    },
  })
  .defineMethods({
    // Drop the old status, then query the current `permission-name`
    _subscribe: ({ permissionName, _status, _handleChange }) => {
      const dropped = _status
        ? [
            {
              removeListener: ["change", _handleChange, { target: _status }],
            },
          ]
        : [];
      if (!permissionName) return [...dropped, RESET];
      if (!navigator.permissions?.query) {
        KitLogger.error("detect-permission", "Permissions API not available");
        return [...dropped, RESET, { isError: true }];
      }
      try {
        return [
          ...dropped,
          RESET,
          {
            _query: navigator.permissions.query({
              name: permissionName as PermissionName,
            }),
          },
        ];
      } catch (e) {
        KitLogger.error("detect-permission", e);
        return [...dropped, RESET, { isError: true }];
      }
    },
  })
  .onPropChanged("permissionName", () => ({ _subscribe: [] }))
  .onPromiseResolved("_query", ({ permissionName, _handleChange }, result) => {
    const status = result._query as PermissionStatus;
    return [
      {
        _query: null,
        _status: status,
        addListener: ["change", _handleChange, { target: status }],
      },
      {
        permissionState: status.state,
        isGranted: status.state === "granted",
        provision: { name: permissionName, state: status.state },
      },
    ];
  })
  .onPromiseRejected("_query", (_el, result) => {
    KitLogger.error("detect-permission", result._query);
    return { ...RESET, isError: true };
  })
  .onConnected(
    // First mount flushes via `onPropChanged`. A move keeps the tracked
    // listener; only a real reconnect re-queries.
    ({ wasMounted, isMoving }) => wasMounted && !isMoving && { _subscribe: [] }
  )
  .onDisconnected(
    ({ isMoving, _status, _handleChange }) =>
      !isMoving && [
        ...(_status
          ? [{ removeListener: ["change", _handleChange, { target: _status }] }]
          : []),
        { _status: null, _query: null },
      ]
  );
