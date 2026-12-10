# DOT UI integration

Base: PR #107 head `3b7d5add16055ce7e5b6fa7391c8549ae3189656`.
Scope: homepage and Data Lab templates, the shared menu and search, ticker,
horizontal article rail, and keyboard/pointer feedback. The changes use the
existing components, CSS tokens, data loaders and chart renderers.

| Paths | Changes |
|---|---|
| `index.html`, `lab.html`, `src/js/menu.js`, `src/js/masthead.js`, `src/js/palette.js` | One labelled drawer, grouped native disclosures, working search; no duplicate masthead toggle. |
| `src/js/lab-main.js`, `src/css/base.css` | Arrow/Home/End tab navigation, touch target sizes, visible focus and responsive rail. |
| `public/carousel.js`, `src/js/live-marquee.js`, `src/js/main.js`, `public/assets/hpa-editorial.css` | Native touch scrolling, arrow controls, keyboard/hover parity and pausable, motion-aware ticker. |
| `tests/dot-ui.browser.mjs` | Loopback Chromium browser checks in desktop and touch viewports. |

Verification: clean lockfile install and production build, 23 Node tests,
10 Pages Python tests, and browser checks at 1440 and 390 px. Data Lab shot
and pass panels were rendered by their existing chart functions.

```bash
npm ci --no-audit --no-fund
npm run build
node --test tests/*.test.mjs
python -m unittest discover -s tests -p 'test_pages*.py'
```

For browser verification, serve `dist` on loopback port 4206 and start a
local Chromium debug session on port 9333 with an open blank page. Run
`node tests/dot-ui.browser.mjs`. Set `HPA_BROWSER_URL` and `HPA_CDP_URL` to
override the loopback defaults.

DOT can cherry-pick the UI commit onto a compatible source tree. If the
phone template has a separate menu or editorial patch, reconcile at the
template boundaries above before running the same checks. No publication
authorization is included.
