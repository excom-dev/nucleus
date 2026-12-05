import { handleEcho } from "./echo.js";
import { handleImg } from "./img.js";
import { handleNames } from "./names.js";
import { handleReturns } from "./returns.js";
import { handleSandbox } from "./sandbox.js";
import { handleSse } from "./sse.js";
import { handleTodos } from "./todos.js";
import { handleWebAuthn } from "./webauthn.js";

/*
 * Only demo routes are mocked. Anything else under `/api/` goes to the
 * network. The release-notice form posts to another origin, which this
 * worker never sees.
 */
export async function handleApi(request) {
  const path = new URL(request.url).pathname;
  if (path.startsWith("/api/todos")) return handleTodos(request);
  if (path.startsWith("/api/names")) return handleNames(request);
  if (path.startsWith("/api/webauthn")) return handleWebAuthn(request);
  if (path === "/api/echo") return handleEcho(request);
  if (path.startsWith("/api/returns")) return handleReturns(request);
  if (path.startsWith("/api/sandbox/")) return handleSandbox(request);
  if (path.startsWith("/api/sse/")) return handleSse(request);
  if (path.startsWith("/api/img/")) return handleImg(request);
  return fetch(request);
}
