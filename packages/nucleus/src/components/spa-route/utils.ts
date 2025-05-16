export const stripTrailingSlash = (url: string) => {
  const urlObj = new URL(url, location.origin);
  const pathname =
    urlObj.pathname.length > 1
      ? urlObj.pathname.replace(/\/$/, "")
      : urlObj.pathname;
  return pathname + urlObj.search + urlObj.hash;
};

export const urlMatchesHref = (url: string, href: string) => {
  const urlObj = new URL(url, location.origin);
  const hrefObj = new URL(href, location.origin);
  const uPathName = stripTrailingSlash(urlObj.pathname);
  const hPathName = stripTrailingSlash(hrefObj.pathname);
  return (
    uPathName === hPathName &&
    urlObj.search === hrefObj.search &&
    urlObj.hash === hrefObj.hash
  );
};
