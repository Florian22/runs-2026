# My 2026 in runs

**Live: https://florian22.github.io/runs-2026/**

An animated globe that replays every 2026 run, from January 4 to December 26, drawing each GPS track in red.

- **Space**: play or pause
- **Left / right arrows**: previous or next run
- **H**: hide the controls, for screen recording
- Click or drag the year strip to jump to a date. Drag the map to pause and look around.

It also works by opening `docs/index.html` in a browser. It needs an internet connection for the map and fonts.

## Files

- `docs/`: the website, served by GitHub Pages. `data.js` holds the runs, `app.js` the timeline, camera and map
- `data/strava-2026-part1.json`, `part2.json`: raw Strava export of all 171 runs
- `build-data.mjs`: rebuilds `docs/data.js` from the export (`node build-data.mjs`)
- `make-public.mjs`, `check-public.mjs`, `lib-geo.mjs`, `data/zones.json`: optional, build a version with trimmed tracks and no times of day

The clock during a run is estimated from start time, elapsed time and distance covered.

Map: OpenFreeMap, OpenMapTiles, OpenStreetMap. Night lights: NASA GIBS. Runs: Strava.
