/** Attribute on <html> while a shared link's state has not been applied yet. */
export const URL_STATE_ATTRIBUTE = "data-url-state";

/** Put this attribute on a region that renders state taken from the URL. */
export const URL_STATE_REGION_ATTRIBUTE = "data-url-state-region";

/** If the client never applies the state, reveal the page anyway after this. */
export const URL_STATE_FAILSAFE_MS = 4000;

/**
 * Tool pages are static HTML that shows default state. When a page is opened
 * from a shared link (it has query parameters), this script marks the document
 * before first paint so regions tagged with URL_STATE_REGION_ATTRIBUTE stay
 * hidden until the client has applied the state from the URL. That way the
 * default state never flashes. The hook that applies the state removes the
 * mark; the timeout is a failsafe in case scripts fail to load.
 */
export const URL_STATE_INIT_SCRIPT = `(function(){try{if(location.search.length>1){var e=document.documentElement;e.setAttribute(${JSON.stringify(
  URL_STATE_ATTRIBUTE,
)},"pending");setTimeout(function(){e.removeAttribute(${JSON.stringify(
  URL_STATE_ATTRIBUTE,
)})},${URL_STATE_FAILSAFE_MS})}}catch(e){}})()`;
