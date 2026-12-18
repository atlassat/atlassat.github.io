# ATLAS project page

Static project page for ATLAS, per-terminal agentic uplink scheduling for LEO direct-to-satellite IoT.
No build step: open `index.html` through any web server (`python -m http.server`) or serve the folder with GitHub Pages.

| Path | Content |
|---|---|
| `index.html` | The page |
| `js/hero.js` | The animated contact at the top |
| `js/worldmodel.js` | World model (orbits, link budget, blockage) that runs the forecast explorer in the browser |
| `js/explorer.js` | Forecast explorer: sky view, 24-hour forecast, per-day statistics |
| `js/charts.js`, `js/results.js` | SVG charts drawn from `data/results.json` |
| `assets/code.zip` | Simulation code and data |

Powered by [JuliaSpace LLC](https://www.juliaspace.com).
