// ==UserScript==
// @name         RWGPS: Highlight and Sort Pinned Routes
// @namespace    local
// @version      0.3
// @description  Float pinned routes to the top of the Routes list and make them stand out
// @match        https://ridewithgps.com
// @match        https://ridewithgps.com/routes*
// @match        https://ridewithgps.com/dashboard*
// @run-at       document-start
// @grant        none
// ==/UserScript==

// @grant none: runs in the page's own context, so wrapping window.fetch
// needs no cross-realm tricks.

(function () {
  'use strict';

  // --- Sort: move pinned routes to the top of the list response ---------
  // The Routes list is virtualized (only visible rows exist in the DOM), so
  // we reorder the data before the app renders it instead of moving rows.
  // Response shape: { results: { routes: [[id, name, ...], ...] } } where the
  // columns follow the `route_fields` query param, so find `pinned` there.
  const origFetch = window.fetch;
  window.fetch = async function (...args) {
    const res = await origFetch.apply(this, args);
    try {
      const req = args[0];
      const url = new URL(String(req && req.url ? req.url : req), location.href);
      if (!url.pathname.endsWith('/explore/personal.json')) return res;

      const col = (url.searchParams.get('route_fields') || '').split(',').indexOf('pinned');
      if (col < 0) return res;

      const data = await res.clone().json();
      const routes = data && data.results && data.results.routes;
      if (!Array.isArray(routes)) return res;

      // Stable partition: pinned first, each group keeps the site's sort order.
      data.results.routes = [
        ...routes.filter((r) => r[col]),
        ...routes.filter((r) => !r[col]),
      ];
      return new Response(JSON.stringify(data), {
        status: res.status,
        statusText: res.statusText,
        headers: res.headers,
      });
    } catch (e) {
      console.warn('[pinned-sort] left response untouched:', e);
      return res;
    }
  };

  // --- Highlight: pure CSS, so React re-renders can't undo it -----------
  // Class names are hashed (e.g. _pinned_3w71n_67), so match on the stable
  // prefix only. :has() needs Firefox 121+.
  const style = document.createElement('style');
  style.textContent = `
    /* Background goes on the row's parent div (_RouteCondensedStats_),
       which wraps the _mainGrid_ row */
    [class*="_RouteCondensedStats_"]:has(svg[class*="_pinned_"]) {
      background: #fff7ed !important;
    }

    /* Always show the pin icon in orange (normally only on hover).
       Keep the native 20px size: the actions column only fits three
       20px icons on one line, so enlarging it wraps the trash icon. */
    svg[class*="_pinned_"] {
      color: #f97316 !important;
      fill: #f97316 !important;
      opacity: 1 !important;
      visibility: visible !important;
    }

    /* Bolder title */
    [class*="_mainGrid_"]:has(svg[class*="_pinned_"]) h4 a {
      font-weight: 700 !important;
    }
  `;
  (document.head || document.documentElement).appendChild(style);
})();
