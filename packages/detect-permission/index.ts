import { DetectPermission } from "./detect-permission";

DetectPermission.define();

export { DetectPermission };
export type {
  DetectPermissionChangedEvent,
  DetectPermissionProvision,
} from "./detect-permission";

type T_HTMLDetectPermissionElement = typeof DetectPermission.CustomElement;
declare global {
  interface HTMLDetectPermissionElement extends T_HTMLDetectPermissionElement {}
  interface Window {
    HTMLDetectPermissionElement: HTMLDetectPermissionElement;
  }
  interface HTMLElementTagNameMap {
    "detect-permission": HTMLDetectPermissionElement;
  }
}
export type { HTMLDetectPermissionElement };
