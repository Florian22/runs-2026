# My 2026 in runs

An animated globe that replays every 2026 run, from January 4 to December 26, drawing each GPS track in red.

Open `site/index.html` in a browser. It needs an internet connection for the map tiles and fonts.

- **Space**: play or pause
- **Left / right arrows**: previous or next run
- **H**: hide the controls, for screen recording
- Click or drag the year strip to jump to a date. Drag the map to pause and look around.

## Files

- `site/app.js`: timeline, camera and map
- `site/data.js`: the runs, including GPS tracks
- `build-data.mjs`: rebuilds `site/data.js` from the raw Strava export
- `data/strava-2026-part1.json`, `part2.json`: raw Strava export of all 171 runs
- `make-public.mjs`: builds `public/`, the trimmed version without times of day
- `check-public.mjs`: checks how close the public tracks get to the hidden places
- `lib-geo.mjs`: shared helpers
- `data/zones.json`: the hidden areas. Keep this file: new random areas would make the old and new versions comparable

## Update the public site

The public site is https://florian22.github.io/my-2026-runs/, served from the `my-2026-runs` repository.

1. Run `node make-public.mjs`, then `node check-public.mjs`.
2. If there is a new regular start or finish place, add it to `data/zones.json` first: existing areas are reused as they are.
3. Commit and push the contents of `public/` to `my-2026-runs`.

The clock during a run is estimated from start time, elapsed time and distance covered.

**Privacy:** `site/data.js` contains exact start and finish points. Keep this repository private and publish only `public/`.

Map: OpenFreeMap, OpenMapTiles, OpenStreetMap. Night lights: NASA GIBS. Runs: Strava.
