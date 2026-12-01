# Mobile Web Simulator

Single-file web tool: side-by-side iPhone 18 Pro and Galaxy S26+ frames for testing mobile layouts, with an Auto tour that opens and scrolls every page on both phones.

Live: https://mobile-web-simulator.vercel.app (Vercel project `mobile-web-simulator`, team `uttarunbhattacharyay-langs-projects`).

## Structure
- `index.html` is the whole app: CSS, markup and JS in one file. No build step, no dependencies (Geist font from Google Fonts).
- Device specs live in the `DEV` array near the top of the script (CSS viewport, DPR, bezel/radius, browser UI insets, UA strings).
- Auto tour: `adapter()` picks a scroll mode per iframe: `direct` (same origin), `helper` (postMessage snippet in `SNIP`), or `none`.
- Layout check (`checkFrame()`): after each tour page scrolls, flags parts that look broken (sideways overflow, broken or stretched images, cut-off text, text under 11px), draws numbered outlines in the iframe (`#msim-marks`) and lists them under the phones. Needs direct access (same origin or proxy).
- `api/proxy.js` (Vercel Edge function, the only non-static file): fetches another site's HTML, injects `<base href>` + the helper, and serves it from the simulator's origin so the tour can scroll and discover links. Refuses top-level and cross-site requests and private hosts. Not available under `python3 -m http.server`; the tour then falls back to the old behaviour.

## Deploying
- Pushing to `main` deploys to production on Vercel automatically. Other branches get preview URLs.
- Keep the root URL serving the simulator: the `mobile-simulator` Claude Code skill downloads it with `curl https://mobile-web-simulator.vercel.app/`.

## Testing changes
- Serve locally: `python3 -m http.server 8000` and open http://localhost:8000.
- Check for console errors and that both phones show the demo page's viewport size (402 x 728 and 384 x 724 with Browser UI on).
- For the Auto tour, test against a small multi-page site served from the same origin.
