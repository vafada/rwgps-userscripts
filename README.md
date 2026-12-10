# rwgps-userscripts

Userscripts that tweak [Ride with GPS](https://ridewithgps.com) in the browser.
They work with [Tampermonkey](https://www.tampermonkey.net/) and similar
userscript managers.

## Scripts

| Script | What it does |
| --- | --- |
| [rwgps-pinned-highlight.user.js](rwgps-pinned-highlight.user.js) | Sorts pinned routes to the top of the Routes list and highlights them |
| [rwgps-heatmap-color.user.js](rwgps-heatmap-color.user.js) | Recolors the global heatmap (blue by default) so it stands out behind red routes, with a button to switch back |
| [rwgps-clickable-rows.user.js](rwgps-clickable-rows.user.js) | Opens a route when you click anywhere on its row in the Routes list |

## Requirements

- Firefox 121 or newer (the pinned highlight uses the CSS `:has()` selector)
- Tampermonkey, or another userscript manager

## Install

Each script is installed on its own:

1. Click the Tampermonkey icon and choose **Create a new script**.
2. Replace the template with the contents of the `.user.js` file.
3. Save with Ctrl+S.
4. Open or reload the matching Ride with GPS page.

To update a script, repeat the steps above and replace the old copy.

## Adding a script

Each feature is a separate `*.user.js` file with its own `@match` rules. Name
new files `rwgps-<feature>.user.js` and add them to the table above. Features
that touch the same page can share a file when they depend on the same code.

## rwgps-pinned-highlight

- **Sorts** pinned routes to the top of the Routes list. The site's own sort
  (Distance, Name, and so on) still applies within the pinned group and within
  the rest.
- **Highlights** pinned rows with a light orange background, a bold title, and
  an always-visible orange pin icon.

![Pinned routes sorted to the top and highlighted](docs/pinned-routes.png)

### How it works

The Routes list is virtualized: only the visible rows exist in the page, so rows
can't be reordered in the DOM. Instead, the script wraps `window.fetch` and
reorders the `/explore/personal.json` response so pinned routes come first,
before the app renders it. The pinned column is found from the request's
`route_fields` parameter.

The highlight is pure CSS, so React re-renders can't undo it. The site uses
hashed class names (for example `_pinned_3w71n_67`), so the selectors match on
the stable prefix only.

The script uses `@grant none` and `@run-at document-start`, so it runs in the
page's own context and patches `fetch` before the first request.

### Troubleshooting

- **Order or highlight doesn't change:** make sure the script is enabled for
  `ridewithgps.com` and set to run at document start, then reload.
- **Console shows `[pinned-sort] left response untouched`:** the response format
  may have changed. The script leaves the data alone when it can't parse it.
- **Highlight stops working after a site update:** the class name prefixes
  (`_pinned_`, `_RouteCondensedStats_`) may have changed. Inspect a pinned row
  and update the selectors.

### Limitations

- Only the Routes page is sorted. The dashboard's Pinned tab may use a
  different endpoint and has not been checked.
- The scripts rely on Ride with GPS's unofficial page structure and may break
  when the site changes.

## rwgps-heatmap-color

Recolors the global heatmap in the route planner. The heatmap tiles are
pre-colored PNGs (a pink-red core, purple middle, and faint cyan halo), so the
script doesn't touch the images. It sets MapLibre raster paint properties
(`raster-hue-rotate`, `raster-saturation`, `raster-opacity`) on the
`global_heatmap` layer, which recolor it when it is drawn.

The default settings turn it blue so it stands out behind a red route. A
**Heatmap: Blue / Original** button appears at the top of the map, just left of
the Layers button, whenever the global heatmap is on. Click it to switch between
the recolored and the original look. Your choice is remembered between visits.

| Blue (default) | Original |
| --- | --- |
| ![Heatmap recolored blue](docs/heatmap-blue.png) | ![Original red heatmap](docs/heatmap-original.png) |

Edit the constants at the top of the script to change the look:

| Setting | Default | Notes |
| --- | --- | --- |
| `HUE_ROTATE` | `240` | Degrees. The core is about 345, so 240 gives blue, 180 teal, 120 green, 60 orange |
| `SATURATION` | `0.2` | `-1` is gray, `1` is more vivid |
| `OPACITY` | `1` | The site default is `0.9` |
| `INCLUDE_PERSONAL` | `false` | Also recolor the personal routes and trips heatmaps |

Hue rotation shifts the whole gradient together, so it picks an overall look
instead of one exact color. The faint halo around roads can turn yellow-green.

### How it works

The map instance isn't exposed globally. The script reads it from the React
fiber on the `.maplibregl-map` element (`stateNode._map`). Toggling a heatmap
removes and re-adds its layer, which resets the paint properties, so the script
re-applies them on every `styledata` and `idle` event. It only writes a value
when it differs, so it doesn't loop.

The script records the site's own values for each layer the first time it sees
it, so "Original" restores exactly what the site set. The button is a fixed
element on `<body>` positioned from the toolbar's Layers button, because the map
container fills the whole page behind the side panels and the elevation bar.

### Limitations

- Reading the map from the React fiber is unofficial and may break when the
  site changes how it mounts the map.
- The button finds the toolbar by the text "Layers". If the site renames it, the
  button falls back to the bottom-left of the window.
- The script matches all of `ridewithgps.com` and does nothing on pages without
  a map.

## rwgps-clickable-rows

Click anywhere on a row in the Routes list to open that route. Ctrl, Cmd,
Shift or middle click opens it in a new tab.

The select checkbox, the edit, pin and delete icons, the expand arrow and
existing links keep their normal behavior. Dragging to select text doesn't open
the route, and neither does clicking inside a row's expanded details.

### How it works

A single click listener on `document` finds the row that was clicked and clicks
its title link, so the site's own navigation is used. Because the listener is
delegated, it also covers rows the virtualized list adds while you scroll.

### Limitations

- The script relies on hashed class name prefixes (`_RouteCondensedStats_`,
  `_mainGrid_`, `_actionsCol_`, `_expandClickTarget_`) and may break when the
  site changes.
- It applies to any page that uses the same route rows, not only `/routes`.
