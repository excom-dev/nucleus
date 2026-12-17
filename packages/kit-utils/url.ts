/** @internal */
export function _jsonToSearchParams(json) {
  const params = new URLSearchParams();
  Object.entries(json).forEach(([key, value]) => {
    if ([undefined, null].includes(value as undefined)) {
      params.append(key, "");
    } else if (typeof value === "object") {
      // URLSearchParams encodes on toString(); no extra encode here
      params.append(key, JSON.stringify(value));
    } else {
      params.append(key, String(value));
    }
  });
  return params;
}

export function mergeSearchParams(
  baseParams: URLSearchParams,
  newParams: URLSearchParams
) {
  const merged = new URLSearchParams(baseParams);
  for (const [key, value] of newParams.entries()) {
    if (merged.has(key)) {
      merged.set(key, value);
    } else {
      merged.append(key, value);
    }
  }
  return merged;
}

/** @internal */
export function _mergeSearchParamsIntoUrl(
  url: string,
  newParams: URLSearchParams
): string {
  const urlObj = new URL(url, window.location.origin);
  const mergedParams = mergeSearchParams(urlObj.searchParams, newParams);
  urlObj.search = mergedParams.toString();
  return urlObj.toString();
}

/**
 * @internal
 * Attributes whose value the browser loads / navigates to: where a
 * data-driven script URL would run.
 */
export const _URL_ATTRS: ReadonlySet<string> = new Set([
  "href",
  "src",
  "action",
  "formaction",
  "srcset",
  "poster",
  "data",
  "xlink:href",
]);

// leading controls / spaces and any tab / newline: the URL parser drops them
const URL_NOISE = /^[\u0000- ]+|[\t\n\r]/g;
const SCRIPT_URL =
  /^(?:javascript:|vbscript:|data:\s*(?:text\/html|application\/xhtml\+xml)\b)/i;

/**
 * @internal
 * `url`, or `null` when loading / navigating to it would run script:
 * `javascript:`, `vbscript:`, `data:text/html` (and XHTML), in any case,
 * with the spaces / controls the browser's URL parser ignores. Other
 * `data:` URLs (images, CSV downloads) pass.
 */
export const _safeUrl = (url: string): string | null =>
  SCRIPT_URL.test(url.replace(URL_NOISE, "")) ? null : url;
