import { debounce } from "throttle-debounce";
import { router } from "./router";

const searchParamsMatch = (
  searchParamsA: URLSearchParams,
  searchParamsB: URLSearchParams
) => {
  if (searchParamsA.size !== searchParamsB.size) {
    return false;
  }
  for (const [key, value] of searchParamsA.entries()) {
    if (searchParamsB.get(key) !== value) {
      return false;
    }
  }
  return true;
};

export const urlMatchesHref = (url: string, href: string) => {
  const urlObj = new URL(url, location.origin);
  const hrefObj = new URL(href, location.origin);
  return (
    urlObj.pathname === hrefObj.pathname &&
    searchParamsMatch(urlObj.searchParams, hrefObj.searchParams) &&
    urlObj.hash === hrefObj.hash
  );
};

export const runRoutes = debounce(5, () => {
  router.runRoutes();
});
