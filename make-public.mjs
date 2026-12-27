// Builds public/ : tracks cut around regular start/finish places, no times of day.
import fs from 'fs'; import crypto from 'crypto'; import {load,decode,encode,clusters,dist,segDist} from './lib-geo.mjs';
const ZF='data/zones.json', R=560; // offset up to 150 m, so at least ~400 m hidden around each place
let zones; // kept, so that a rebuild hides exactly the same areas
if(fs.existsSync(ZF)) zones=JSON.parse(fs.readFileSync(ZF)); else {
  const rnd=()=>crypto.randomInt(1e6)/1e6;
  zones=clusters().filter(c=>c.pts.length>=4||c.p==='Rennes'||c.p==='Calgary').map(c=>{const a=rnd()*2*Math.PI,m=60+rnd()*90;return [c.c[0]+Math.sin(a)*m/111195,c.c[1]+Math.cos(a)*m/111195/Math.cos(c.c[0]*Math.PI/180)]});
  fs.writeFileSync(ZF,JSON.stringify(zones)); }
const out=load().map(r=>{ const parts=[]; let p=[]; const flush=()=>{if(p.length>1)parts.push(p);p=[]};
  if(r.g) for(const q of decode(r.g)){ if(zones.some(z=>dist(q,z)<R)){flush();continue} if(p.length&&zones.some(z=>segDist(p.at(-1),q,z)<R))flush(); p.push(q); } flush();
  const o={n:r.n,t:r.t.slice(0,10),p:r.p,c:r.c,km:+r.km.toFixed(1),mv:Math.round(r.mv/60)*60,up:r.up,g:parts.map(encode)}; if(r.g&&!parts.length)o.h=1; return o; });
fs.mkdirSync('public',{recursive:true});
fs.writeFileSync('public/data.js','window.RUNS = '+JSON.stringify(out)+';\n');
for(const f of ['app.js','style.css'])fs.copyFileSync('site/'+f,'public/'+f);
fs.writeFileSync('public/index.html',fs.readFileSync('site/index.html','utf8').replace('<title>','<meta name="robots" content="noindex">\n<title>'));
fs.writeFileSync('public/.nojekyll','');
fs.writeFileSync('public/README.md',`# My 2026 in runs

An animated globe that replays my 2026 runs, drawing each track in red.

Space plays or pauses, the left and right arrows change run, H hides the controls. Parts of the tracks and the times of day are left out for privacy.

Map: OpenFreeMap, OpenMapTiles, OpenStreetMap. Night lights: NASA GIBS. Runs: Strava.
`);
