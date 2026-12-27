import fs from 'fs'; import {load,decode,clusters,dist,segDist} from './lib-geo.mjs';
const txt=fs.readFileSync('public/data.js','utf8'), pub=JSON.parse(txt.replace(/^window.RUNS = /,'').replace(/;\s*$/,'')), raw=load();
const S=clusters().filter(c=>c.pts.length>=4||c.p==='Rennes'||c.p==='Calgary'); const segs=pub.flatMap(r=>r.g.map(decode));
const near=q=>Math.min(...segs.flatMap(s=>s.slice(1).map((b,i)=>segDist(s[i],b,q))));
S.forEach((c,i)=>console.log('place',i+1,c.p,'nearest line to centre',Math.round(near(c.c)),'m, to any real start/end',Math.round(Math.min(...c.pts.map(near))),'m'));
console.log('times of day in data:',/T\d\d:\d\d/.test(txt),'| keys',[...new Set(pub.flatMap(Object.keys))].join());
const L=g=>g.reduce((s,p)=>s+p.slice(1).reduce((a,b,i)=>a+dist(p[i],b),0),0);
console.log('drawn',Math.round(L(segs)/1000),'of',Math.round(L(raw.filter(r=>r.g).map(r=>decode(r.g)))/1000),'km; hidden runs',pub.filter(r=>r.h).length,'; total km',pub.reduce((s,r)=>s+r.km,0).toFixed(1),raw.reduce((s,r)=>s+r.km,0).toFixed(1),'; h',pub.reduce((s,r)=>s+r.mv,0)/3600);
