# RWGPS: Highlight and Sort Pinned Routes

A Tampermonkey userscript for [Ride with GPS](https://ridewithgps.com) that makes
pinned routes easier to see on the Routes page.

- **Sorts** pinned routes to the top of the list. The site's own sort (Distance,
  Name, and so on) still applies within the pinned group and within the rest.
- **Highlights** pinned rows with a light orange background, a bold title, and an
  always-visible orange pin icon.

## Requirements

- Firefox 121 or newer (the highlight uses the CSS `:has()` selector)
- [Tampermonkey](https://www.tampermonkey.net/)

## Install

1. Click the Tampermonkey icon and choose **Create a new script**.
2. Replace the template with the contents of
   [rwgps-pinned-highlight.user.js](rwgps-pinned-highlight.user.js).
3. Save with Ctrl+S.
4. Open or reload <https://ridewithgps.com/routes>.

To update, repeat the steps above and replace the old script.

## How it works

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

## Troubleshooting

- **Order or highlight doesn't change:** make sure the script is enabled for
  `ridewithgps.com` and set to run at document start, then reload.
- **Console shows `[pinned-sort] left response untouched`:** the response format
  may have changed. The script leaves the data alone when it can't parse it.
- **Highlight stops working after a site update:** the class name prefixes
  (`_pinned_`, `_RouteCondensedStats_`) may have changed. Inspect a pinned row
  and update the selectors.

## Limitations

- Only the Routes page is sorted. The dashboard's Pinned tab may use a
  different endpoint and has not been checked.
- This relies on Ride with GPS's unofficial page structure and may break when
  the site changes.
