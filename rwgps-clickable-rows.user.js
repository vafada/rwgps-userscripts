// ==UserScript==
// @name         RWGPS: Clickable Route Rows
// @namespace    local
// @version      0.1
// @description  Click anywhere on a row in the Routes list to open that route
// @match        https://ridewithgps.com/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

// Matches the whole site because it is a SPA: you can reach the Routes list
// without a page load. The selectors only match route rows.

(function () {
  'use strict';

  // Class names are hashed (e.g. _mainGrid_3w71n_151), so match on the stable
  // prefix only. This is the visible line of a row, not its expanded details.
  const ROW = '[class*="_RouteCondensedStats_"] > [class*="_mainGrid_"]';

  // Clicks on these keep their normal behavior. Whole columns are listed so a
  // near miss on a small icon doesn't open the route.
  const IGNORE = [
    'a',
    'button',
    'input',
    'label',
    '[role="button"]',
    `${ROW} > :first-child`, // select checkbox
    '[class*="_actionsCol_"]', // edit, pin, delete
    `${ROW} > :has(> [class*="_expandClickTarget_"])`, // expand arrow
  ].join(',');

  // The title link of the clicked row, or null if the click isn't ours.
  function routeLink(event) {
    const target = event.target;
    if (!(target instanceof Element) || event.defaultPrevented) return null;
    const row = target.closest(ROW);
    if (!row || target.closest(IGNORE)) return null;
    return row.querySelector('h4 a[href^="/routes/"]');
  }

  function onClick(event) {
    // 0 is the main button, 1 the middle button.
    if (event.button !== (event.type === 'click' ? 0 : 1)) return;
    const link = routeLink(event);
    if (!link) return;
    // Dragging to select text ends with a click; don't navigate away.
    if (String(window.getSelection())) return;

    if (event.button === 1 || event.ctrlKey || event.metaKey || event.shiftKey) {
      window.open(link.href, '_blank', 'noopener');
    } else {
      // Click the real link so the site's own router handles the navigation.
      link.click();
    }
  }

  // Delegated on document, so rows added by the virtualized list work too, and
  // the site's own handlers run first.
  document.addEventListener('click', onClick);
  document.addEventListener('auxclick', onClick);
  // Stop a middle click on a row from starting autoscroll.
  document.addEventListener('mousedown', (event) => {
    if (event.button === 1 && routeLink(event)) event.preventDefault();
  });

  const style = document.createElement('style');
  style.textContent = `
    ${ROW} { cursor: pointer; }
    ${ROW} > :first-child,
    ${ROW} > [class*="_actionsCol_"] { cursor: auto; }
  `;
  document.head.appendChild(style);
})();
