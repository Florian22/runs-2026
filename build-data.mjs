// Turns the raw Strava export (data/strava-2026-part*.json) into docs/data.js
import fs from 'fs';
const raw = ['data/strava-2026-part1.json','data/strava-2026-part2.json'].flatMap(f => JSON.parse(fs.readFileSync(f,'utf8')).activities);
raw.sort((a,b) => a.start_local < b.start_local ? -1 : 1);
const NAMES = {'Montreal, Canada':['Montréal','Canada']};
let place = null;
const runs = raw.map(a => {
  // Treadmill runs carry no location: keep them wherever the previous run was
  if (a.location_summary) place = NAMES[a.location_summary] || a.location_summary.split(', ');
  const s = a.summary;
  return { n:a.name, t:a.start_local, p:place[0], c:place[1], km:+(s.distance/1000).toFixed(3),
    mv:s.moving_time, el:s.elapsed_time, up:Math.round(s.elevation_gain||0), g:a.reduced_polyline||'' };
});
fs.writeFileSync('docs/data.js', 'window.RUNS = ' + JSON.stringify(runs) + ';\n');
const by = {}; for (const r of runs) { const b = by[r.p] ??= {runs:0,km:0}; b.runs++; b.km += r.km; }
console.log(runs.length, 'runs', runs.reduce((s,r)=>s+r.km,0).toFixed(1), 'km', (runs.reduce((s,r)=>s+r.mv,0)/3600).toFixed(1),'h', runs.reduce((s,r)=>s+r.up,0),'m', by);
