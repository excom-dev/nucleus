import { Router } from "./router-constructor";
export * from "./router-constructor";

export const router = new Router();
if (import.meta.env.DEV) {
    window.router = router
}