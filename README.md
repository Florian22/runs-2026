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
- `build-data.mjs`: rebuilds `site/data.js` from a raw Strava export in `data/` (not committed)

The clock during a run is estimated from start time, elapsed time and distance covered.

**Privacy:** `site/data.js` contains exact start and finish points. Trim them before making this repository or site public.

Map: OpenFreeMap, OpenMapTiles, OpenStreetMap. Night lights: NASA GIBS. Runs: Strava.
