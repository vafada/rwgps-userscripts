// ==UserScript==
// @name         RWGPS: Heatmap Color
// @namespace    local
// @version      0.2
// @description  Recolor the global heatmap so it stands out behind red routes, with a button to switch back
// @match        https://ridewithgps.com/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

// The heatmap tiles are pre-colored PNGs (pink-red core, purple middle, faint
// cyan halo), so the PNGs can't be recolored by the site. Instead we set
// MapLibre raster paint properties on the heatmap layer, which recolor it at
// draw time. Hue rotation shifts the whole gradient together, so it picks a
// look rather than one exact color.

(function () {
  'use strict';

  // --- Settings -----------------------------------------------------------
  // Core line is ~345 deg (pink-red). 240 deg rotates it to blue.
  // Try ~120 for green, ~180 for teal, ~60 for orange.
  const HUE_ROTATE = 240;
  const SATURATION = 0.2; // -1 (gray) to 1 (more vivid)
  const OPACITY = 1; // site default is 0.9
  const INCLUDE_PERSONAL = false; // also recolor personal routes/trips heatmaps
  // ------------------------------------------------------------------------

  const STORAGE_KEY = 'rwgps-heatmap-color-enabled';
  const BUTTON_ID = 'rwgps-heatmap-color-btn';
  const PROPS = ['raster-hue-rotate', 'raster-saturation', 'raster-opacity'];
  const COLORED = {
    'raster-hue-rotate': HUE_ROTATE,
    'raster-saturation': SATURATION,
    'raster-opacity': OPACITY,
  };

  // Remember the choice between visits. Storage can throw (private window,
  // blocked site data), so fall back to "enabled" and just don't persist.
  let enabled = true;
  try {
    enabled = localStorage.getItem(STORAGE_KEY) !== '0';
  } catch (e) {}

  // The map instance isn't exposed globally. MapLibre's container element has
  // a React fiber whose stateNode holds it as `_map`. Unofficial: may break
  // if the site changes how it mounts the map.
  function findMap() {
    const el = document.querySelector('.maplibregl-map');
    if (!el) return null;
    const key = Object.keys(el).find((k) => k.startsWith('__reactFiber$'));
    for (let f = key && el[key]; f; f = f.return) {
      const m = f.stateNode && f.stateNode._map;
      if (m && typeof m.setPaintProperty === 'function') return m;
    }
    return null;
  }

  function isTarget(layer) {
    if (layer.type !== 'raster') return false;
    if (layer.id === 'global_heatmap') return true;
    return INCLUDE_PERSONAL && /_heatmap$/.test(layer.id);
  }

  // What the site set on each layer before we touched it, so the "original"
  // state restores exactly that. Captured the first time we see a layer.
  const originals = new Map();
  function original(map, layer) {
    if (!originals.has(layer.id)) {
      const o = {};
      for (const p of PROPS) o[p] = map.getPaintProperty(layer.id, p);
      originals.set(layer.id, o);
    }
    return originals.get(layer.id);
  }

  function apply(map) {
    const style = map.getStyle();
    if (!style || !style.layers) return;
    let changed = false;
    for (const layer of style.layers) {
      if (!isTarget(layer)) continue;
      // Always record the site's values first, even when starting enabled,
      // or "original" would capture our own colored values.
      const orig = original(map, layer);
      const want = enabled ? COLORED : orig;
      for (const prop of PROPS) {
        // Only write when different: setPaintProperty fires 'styledata',
        // which would otherwise call us again forever. Passing undefined
        // resets a property the site never set back to its default.
        if (map.getPaintProperty(layer.id, prop) !== want[prop]) {
          map.setPaintProperty(layer.id, prop, want[prop]);
          changed = true;
        }
      }
    }
    // The map doesn't always redraw on its own after a paint change.
    if (changed) map.triggerRepaint();
  }

  function heatmapVisible(map) {
    return (
      !!map.getLayer('global_heatmap') &&
      map.getLayoutProperty('global_heatmap', 'visibility') !== 'none'
    );
  }

  // The map container fills the whole page behind the side panels and the
  // elevation bar, so anchoring to its corners hides the button. Instead,
  // place a fixed button just left of the toolbar's "Layers" button.
  function placeButton(btn) {
    const layers = [...document.querySelectorAll('button')].find((b) =>
      /^\s*Layers\s*$/.test(b.textContent)
    );
    if (layers) {
      const r = layers.getBoundingClientRect();
      btn.style.top = r.top + (r.height - btn.offsetHeight) / 2 + 'px';
      btn.style.left = 'auto';
      btn.style.right = window.innerWidth - r.left + 12 + 'px';
      btn.style.bottom = 'auto';
    } else {
      // Fallback if the toolbar isn't found: bottom-left of the window.
      btn.style.top = 'auto';
      btn.style.right = 'auto';
      btn.style.left = '12px';
      btn.style.bottom = '12px';
    }
  }

  // A small button that switches between the recolored and original heatmap.
  // It only shows while the global heatmap is on, since it does nothing
  // otherwise.
  function syncButton(map) {
    let btn = document.getElementById(BUTTON_ID);
    if (!heatmapVisible(map)) {
      if (btn) btn.style.display = 'none';
      return;
    }
    if (!btn) {
      btn = document.createElement('button');
      btn.id = BUTTON_ID;
      btn.type = 'button';
      btn.style.cssText = [
        'position:fixed',
        'z-index:1000',
        'padding:6px 10px',
        'font:600 12px/1 system-ui,sans-serif',
        'color:#fff',
        'border:0',
        'border-radius:14px',
        'cursor:pointer',
        'box-shadow:0 1px 4px rgba(0,0,0,.35)',
      ].join(';');
      btn.addEventListener('click', () => {
        enabled = !enabled;
        try {
          localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0');
        } catch (e) {}
        apply(map);
        syncButton(map);
      });
      // On <body>, not inside the React-managed page, so re-renders keep it.
      document.body.appendChild(btn);
    }
    btn.style.display = '';
    btn.style.background = enabled ? '#2563eb' : '#6b7280';
    btn.textContent = enabled ? 'Heatmap: Blue' : 'Heatmap: Original';
    btn.title = 'Switch the heatmap between the recolored and original look';
    placeButton(btn);
  }

  // Toggling the heatmap removes and re-adds its layer, which resets its paint
  // properties, so re-apply on every style change.
  let current = null;
  function attach(map) {
    current = map;
    const run = () => {
      try {
        apply(map);
        syncButton(map);
      } catch (e) {
        console.warn('[heatmap-color] failed to apply:', e);
      }
    };
    map.on('styledata', run);
    map.on('idle', run);
    // Panels can resize or collapse, which moves the toolbar.
    window.addEventListener('resize', run);
    run();
    console.log('[heatmap-color] attached');
  }

  // The site is a SPA and can recreate the map when you navigate, so keep
  // checking for a new instance.
  setInterval(() => {
    const map = findMap();
    if (map && map !== current) attach(map);
  }, 1500);
})();
