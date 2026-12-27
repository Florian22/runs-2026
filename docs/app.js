'use strict';
const $ = id => document.getElementById(id);
const RUNS = window.RUNS, N = RUNS.length, YEAR = 2026;
const clamp = (x,a=0,b=1) => Math.min(b, Math.max(a,x));
const lerp = (a,b,k) => a + (b-a)*k;
const ease = k => { k = clamp(k); return k<.5 ? 4*k*k*k : 1-Math.pow(-2*k+2,3)/2; };
const smooth = (a,b,x) => { const k = clamp((x-a)/(b-a)); return k*k*(3-2*k); };
const RAD = Math.PI/180;
const mx = lon => (lon+180)/360;
const my = lat => (1 - Math.log(Math.tan(Math.PI/4 + lat*RAD/2))/Math.PI)/2;
const unY = y => (2*Math.atan(Math.exp(Math.PI*(1-2*y))) - Math.PI/2)/RAD;
const haversine = (a,b) => { // km, [lon,lat]
  const s = Math.sin((b[1]-a[1])*RAD/2)**2 + Math.cos(a[1]*RAD)*Math.cos(b[1]*RAD)*Math.sin((b[0]-a[0])*RAD/2)**2;
  return 12742*Math.asin(Math.sqrt(s));
};
function decode(s){
  let i=0, la=0, lo=0; const out=[];
  const next = () => { let b=0, sh=0, c; do { c=s.charCodeAt(i++)-63; b|=(c&31)<<sh; sh+=5; } while(c>=32); return b&1 ? ~(b>>1) : b>>1; };
  while(i<s.length){ la+=next(); lo+=next(); out.push([lo/1e5, la/1e5]); }
  return out;
}
function great(a,b,n=64){ // great-circle points
  const v = ([lo,la]) => [Math.cos(la*RAD)*Math.cos(lo*RAD), Math.cos(la*RAD)*Math.sin(lo*RAD), Math.sin(la*RAD)];
  const p=v(a), q=v(b), w=Math.acos(clamp(p[0]*q[0]+p[1]*q[1]+p[2]*q[2],-1,1)), out=[];
  if (w<1e-9) return [a,b];
  for(let i=0;i<=n;i++){ const k=i/n, s=Math.sin((1-k)*w)/Math.sin(w), t=Math.sin(k*w)/Math.sin(w), r=p.map((x,j)=>x*s+q[j]*t);
    out.push([Math.atan2(r[1],r[0])/RAD, Math.asin(clamp(r[2],-1,1))/RAD]); }
  return out;
}
const along = (pts,k) => { const f=clamp(k)*(pts.length-1), i=Math.min(pts.length-2,Math.floor(f)); return [lerp(pts[i][0],pts[i+1][0],f-i), lerp(pts[i][1],pts[i+1][1],f-i)]; };

/* ---------- Runs, stays, timeline ---------- */
let cKm=0, cMv=0, cUp=0;
RUNS.forEach((r,i) => {
  r.i=i; r.el??=0; r.ms=Date.parse(r.t.length>10?r.t+'Z':r.t+'T12:00:00Z'); // local wall-clock, handled as UTC
  // A track can be several pieces, when parts of it are hidden for privacy
  r.pts=[]; r.cut=new Set(); for(const s of [r.g].flat()){ if(r.pts.length) r.cut.add(r.pts.length); r.pts.push(...decode(s)); } r.d=[0];
  for(let j=1;j<r.pts.length;j++) r.d.push(r.d[j-1]+(r.cut.has(j)?0:haversine(r.pts[j-1],r.pts[j])));
  r.len=r.d.at(-1);
  if(r.pts.length>1){ const X=r.pts.map(p=>mx(p[0])), Y=r.pts.map(p=>my(p[1])); r.box=[Math.min(...X),Math.min(...Y),Math.max(...X),Math.max(...Y)]; }
  r.km0=cKm; r.mv0=cMv; r.up0=cUp; cKm+=r.km; cMv+=r.mv; cUp+=r.up;
});
const TOTAL={km:cKm,mv:cMv,up:cUp};
const stays=[];
for(const r of RUNS){ const s=stays.at(-1); if(s && s.p===r.p) s.runs.push(r); else stays.push({p:r.p,c:r.c,runs:[r]}); }
const places={};
for(const s of stays){
  s.runs.forEach((r,j)=>{ r.box ??= (s.runs.slice(0,j).reverse().find(q=>q.pts.length>1) || s.runs.find(q=>q.pts.length>1)).box; });
  const P=places[s.p] ??= {p:s.p,c:s.c,km:0,n:0,first:s.runs[0].i, at:null};
  s.runs.forEach(r=>{P.km+=r.km;P.n++; if(!P.at && r.pts.length) P.at=r.pts[0];});
}
const TRIPS=[]; // consecutive stays away from the main region count as one trip
const PL=Object.values(places).sort((a,b)=>b.km-a.km);

stays.forEach((s,i)=>{ if(s.p===PL[0].p) return; const a=s.runs[0].ms, b=s.runs.at(-1).ms, l=TRIPS.at(-1);
  if(l && l.i===i-1){ l.i=i; l.b=b; l.name+=', '+s.p; } else TRIPS.push({i,a,b,name:s.p}); });

const segs=[]; let T=0;
const add=(o,dur)=>{ o.a=T; o.b=T+=dur; segs.push(o); return o; };
add({k:'intro'},6);
stays.forEach((s,si)=>{
  if(si){ const a=places[stays[si-1].p].at, b=places[s.p].at, km=haversine(a,b); add({k:'fly',from:stays[si-1],to:s,km,arc:great(a,b),i:s.runs[0].i}, km>500?6.5:3.6); }
  s.a=T;
  const trip=s.runs.length<10;
  s.runs.forEach((r,j)=>{
    let d = trip ? 2.2+r.km*.09 : .45+r.km*.025;
    if(!trip && (r.km>=19.5 || j===0)) d=2.4;          // let long runs and arrivals breathe
    if(!r.pts.length) d=.6;
    add({k:'run',r,s,i:r.i},d);
  });
  s.b=T;
});
const OUT=add({k:'outro'},7);
const flies=segs.filter(s=>s.k==='fly'), runSeg=segs.filter(s=>s.k==='run');
const segAt=t=>{ let lo=0,hi=segs.length-1; while(lo<hi){const m=(lo+hi)>>1; if(segs[m].b<=t) lo=m+1; else hi=m;} return segs[lo]; };

/* ---------- Camera: a pure function of playback time ---------- */
let W,H,pad;
const DT=.1;
const globeZoom=lat=>{ const R=Math.min(W,(H-pad.top-pad.bottom)*1.12)*.55; return Math.log2(R*2*Math.PI*Math.cos(lat*RAD)/512); };
function fit(b,max=14.4){
  const w=Math.max(b[2]-b[0],1e-9), h=Math.max(b[3]-b[1],1e-9), side=W>760?90:30;
  const z=Math.log2(Math.min((W-2*side)/w,(H-pad.top-pad.bottom-50)/h)/512);
  return [(b[0]+b[2])/2,(b[1]+b[3])/2,Math.min(z,max)];
}
function planCamera(){
  W=innerWidth; H=innerHeight; pad=W>760?{top:110,bottom:175,left:0,right:0}:{top:120,bottom:160,left:0,right:0};
  for(const s of stays){
    const trip=s.runs.length<10, rs=runSeg.filter(q=>q.s===s), n=Math.ceil((s.b-s.a)/DT)+1;
    const target=rs.map((q,j)=>{ // frame the current run plus its neighbours, so the camera glides
      const near=trip?[q]:rs.slice(Math.max(0,j-1),j+3);
      return fit(near.map(x=>x.r.box).reduce((m,b)=>[Math.min(m[0],b[0]),Math.min(m[1],b[1]),Math.max(m[2],b[2]),Math.max(m[3],b[3])]));
    });
    const rawCam=[]; let j=0;
    for(let i=0;i<n;i++){ const t=s.a+i*DT; while(j<rs.length-1 && rs[j].b<=t) j++; rawCam.push(target[j]); }
    const sg=(trip?.55:1.3)/DT, R=Math.ceil(sg*2.6), k=[]; let ks=0;
    for(let i=-R;i<=R;i++){ const g=Math.exp(-i*i/(2*sg*sg)); k.push(g); ks+=g; }
    s.cam=rawCam.map((_,i)=>{ const o=[0,0,0]; for(let q=-R;q<=R;q++){ const c=rawCam[clamp(i+q,0,n-1)], g=k[q+R]/ks; o[0]+=c[0]*g;o[1]+=c[1]*g;o[2]+=c[2]*g; } return o; });
  }
}
const camOf=(s,t)=>{ const f=clamp((t-s.a)/DT,0,s.cam.length-1), i=Math.min(s.cam.length-2,Math.floor(f)), a=s.cam[i], b=s.cam[i+1], k=f-i;
  return {c:[lerp(a[0],b[0],k)*360-180, unY(lerp(a[1],b[1],k))], z:lerp(a[2],b[2],k)}; };
function camera(t,g){
  let c,z;
  const u=(t-g.a)/(g.b-g.a);
  if(g.k==='run'){ ({c,z}=camOf(g.s,t)); }
  else if(g.k==='fly'){
    const A=camOf(g.from,g.from.b), B=camOf(g.to,g.to.a);
    g.path ??= {}; if(g.path.w!==W||g.path.h!==H) g.path={w:W,h:H,pts:great(A.c,B.c)};
    c=along(g.path.pts,ease((u-.24)/.5));
    const far=g.km>500;
    const top=far ? globeZoom(c[1])+.25 : Math.min(A.z,B.z,Math.log2(Math.min(W,H-pad.top-pad.bottom)*.62/(g.km/40075/Math.cos(c[1]*RAD))/512));
    z = u<.5 ? lerp(A.z,top,ease(u/.44)) : lerp(top,B.z,ease((u-.54)/.46));
  } else if(g.k==='intro'){
    const B=camOf(stays[0],stays[0].a), k=ease((u-.42)/.58), spin=ease(u/.62);
    c=[lerp(B.c[0]+75,B.c[0],spin), lerp(24,B.c[1],spin)]; z=lerp(globeZoom(c[1]),B.z,k);
  } else {
    const A=camOf(stays.at(-1),stays.at(-1).b), k=ease(u/.55);
    c=[lerp(A.c[0],-60,ease((u-.12)/.55)), lerp(A.c[1],36,ease((u-.12)/.55))]; z=lerp(A.z,globeZoom(c[1]),k);
  }
  return {center:c, zoom:z, pitch:38*smooth(8.5,11.5,z), bearing:0, padding:pad};
}

/* ---------- HUD ---------- */
const MON=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
const DOW=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const two=n=>String(n).padStart(2,'0');
const set=(id,v)=>{ const e=$(id); if(e._v!==v){ e._v=v; e.textContent=v; } };
const fmt=n=>Math.round(n).toLocaleString('en-CA').replace(/,/g,' ');
const pace=r=>{ const s=Math.round(r.mv/r.km); return `${Math.floor(s/60)}:${two(s%60)} /km`; };
function setPlace(a,b){ const e=$('place'), v=a+'|'+b; if(e._v===v) return; e._v=v; const s=document.createElement('small'); s.textContent=b; e.replaceChildren(a,' ',s); }
function hud(t,g){
  let ms, i=g.i, p=0;
  if(g.k==='intro'){ ms=RUNS[0].ms; i=0; }
  else if(g.k==='outro'){ ms=RUNS[N-1].ms+RUNS[N-1].el*1000; i=N; }
  else if(g.k==='fly'){ const A=RUNS[i-1]; ms=lerp(A.ms+A.el*1000,RUNS[i].ms,ease((t-g.a)/(g.b-g.a))); }
  else { p=progress(t,g); ms=g.r.ms+p*g.r.el*1000; }
  const d=new Date(ms);
  set('date',`${MON[d.getUTCMonth()]} ${two(d.getUTCDate())}`);
  set('clock',RUNS[0].t.length===10 ? `${DOW[d.getUTCDay()]} ${YEAR}` : `${YEAR}  ${two(d.getUTCHours())}:${two(d.getUTCMinutes())}:${two(d.getUTCSeconds())}`);
  const r=g.r;
  if(g.k==='run'){ setPlace(r.p,r.c); set('rName',r.n);
    set('rStats',`${(r.km*p).toFixed(1)} / ${r.km.toFixed(1)} km   ${pace(r)}   +${r.up} m${r.pts.length?'':r.h?'   track hidden':'   no GPS track'}`); }
  else if(g.k==='fly'){ setPlace(`${g.from.p} → ${g.to.p}`,''); set('rName','On the move'); set('rStats',`${fmt(g.km)} km away`); }
  else { setPlace(g.k==='intro'?stays[0].p:stays.at(-1).p, g.k==='intro'?stays[0].c:stays.at(-1).c); set('rName',''); set('rStats',''); }
  const b=RUNS[i], km=b?b.km0+b.km*p:TOTAL.km, mv=b?b.mv0+b.mv*p:TOTAL.mv, up=b?b.up0+b.up*p:TOTAL.up;
  set('tKm',fmt(km)); set('tRuns',String(b?i+(p>=1?1:0):N)); set('tTime',Math.floor(mv/3600)+' h'); set('tUp',fmt(up));
  $('title').style.opacity = g.k==='intro' ? (smooth(0,.6,t)*(1-smooth(2.6,3.8,t))) : 0;
  const ended = g.k==='outro' && t>g.a+3.6;
  $('end').hidden=!ended; $('when').style.opacity=$('totals').style.opacity = (g.k==='intro'&&t<3.2)||ended ? 0 : 1;
  drawYear(ms,b?i:N);
}
const progress=(t,g)=>{ const u=clamp((t-g.a)/(g.b-g.a)/.92); return u<1 ? lerp(u,u*u*(3-2*u),.6) : 1; };

/* ---------- Year strip ---------- */
const Y0=Date.UTC(YEAR,0,1), DAY=864e5, DAYS=365;
const yc=$('year'), yx=yc.getContext('2d'); let hover=null;
const maxKm=Math.max(...RUNS.map(r=>r.km));
function drawYear(ms,done){
  const r=devicePixelRatio||1, w=yc.clientWidth, h=yc.clientHeight;
  if(yc.width!==Math.round(w*r)||yc.height!==Math.round(h*r)){ yc.width=Math.round(w*r); yc.height=Math.round(h*r); }
  yx.setTransform(r,0,0,r,0,0); yx.clearRect(0,0,w,h);
  const X=m=>(m-Y0)/DAY/DAYS*w, base=h-32, bw=Math.max(2,w/DAYS*.72);
  yx.font='500 14px "Barlow Condensed",sans-serif'; yx.textBaseline='top';
  yx.fillStyle='#334054'; yx.fillRect(0,base,w,1);
  MON.forEach((m,i)=>{ const x=X(Date.UTC(YEAR,i,1)); yx.fillStyle='#334054'; yx.fillRect(x,base,1,5); yx.fillStyle='#9aa6b8'; yx.fillText(w<500?m[0]:m,x+4,base+3); });
  RUNS.forEach((q,i)=>{ const hh=Math.max(2,q.km/maxKm*(base-6)); yx.fillStyle=i===hover?'#fff':i<done?'#ff3323':i===done?'#ffb3aa':'#4a586e'; yx.fillRect(X(Math.floor(q.ms/DAY)*DAY),base-hh,bw,hh); });
  // Trips away from the main region
  for(const q of TRIPS){ const a=X(q.a-DAY/2), b=Math.max(a+4,X(q.b+DAY/2)); yx.fillStyle='#e9edf3'; yx.fillRect(a,h-10,b-a,3);
    if(w>=900){ const lw=yx.measureText(q.name).width, right=b+6+lw<w; yx.fillText(q.name,right?b+6:a-6-lw,h-16); } }
  yx.fillStyle='#fff'; yx.fillRect(clamp(X(ms),0,w-2),0,2,base+1);
  if(yc._i!==done){ yc._i=done; const q=RUNS[Math.min(done,N-1)]; yc.setAttribute('aria-valuemax',N-1); yc.setAttribute('aria-valuenow',q.i); yc.setAttribute('aria-valuetext',`${q.t.slice(0,10)}, ${q.p}, ${q.km.toFixed(1)} km`); }
}
const runNear=e=>{ const b=yc.getBoundingClientRect(), ms=Y0+clamp((e.clientX-b.left)/b.width)*DAYS*DAY; return RUNS.reduce((m,r)=>Math.abs(r.ms-ms)<Math.abs(m.ms-ms)?r:m); };
let scrub=false;
yc.addEventListener('pointerdown',e=>{ scrub=true; yc.setPointerCapture(e.pointerId); seek(runSeg[runNear(e).i].a+.02); });
yc.addEventListener('pointermove',e=>{ const r=runNear(e); hover=r.i; yc.title=`${r.t.slice(0,10)}  ${r.p}  ${r.km.toFixed(1)} km  ${r.n}`; if(scrub) seek(runSeg[r.i].a+.02); else dirty=true; });
yc.addEventListener('pointerup',()=>scrub=false); yc.addEventListener('pointercancel',()=>scrub=false);
yc.addEventListener('pointerleave',()=>{hover=null;dirty=true;});

/* ---------- Playback ---------- */
let t=0, playing=false, speed=1, last=0, dirty=true, freeCam=false, ready=false, map;
function setPlaying(v){ playing=v; if(v){ if(t>=T) t=0; freeCam=false; } last=performance.now(); $('play').textContent=v?'Pause':'Play'; dirty=true; }
function seek(v){ t=clamp(v,0,T); freeCam=false; dirty=true; }
function step(dir){ const g=segAt(t), i=g.k==='run'?g.i+dir:g.k==='intro'?0:g.k==='outro'?N-1:dir>0?g.i:g.i-1; seek(runSeg[clamp(i,0,N-1)].a+.02); }

const track=(r,n=r.pts.length,head)=>{ const parts=[]; let p=[]; for(let j=0;j<n;j++){ if(r.cut.has(j)){parts.push(p);p=[];} p.push(r.pts[j]); } if(head&&!r.cut.has(n)) p.push(head); parts.push(p);
  return {type:'Feature',properties:{},geometry:{type:'MultiLineString',coordinates:parts.filter(q=>q.length>1)}}; };
const EMPTY={type:'FeatureCollection',features:[]};
const line=c=>({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:c}});
let shownRuns=0, shownArcs=0, liveKey='';
function mapState(t,g){
  const done = g.k==='intro'?0 : g.k==='outro'?N : g.i;
  for(;shownRuns<done;shownRuns++) map.setFeatureState({source:'runs',id:shownRuns},{on:true});
  while(shownRuns>done) map.setFeatureState({source:'runs',id:--shownRuns},{on:false});
  const ad=flies.filter(f=>f.b<=t).length;
  for(;shownArcs<ad;shownArcs++) map.setFeatureState({source:'arcs',id:shownArcs},{on:true});
  while(shownArcs>ad) map.setFeatureState({source:'arcs',id:--shownArcs},{on:false});
  PL.forEach((p,i)=>{ const on=done>p.first||(g.k==='run'&&g.i>=p.first)||(g.k==='fly'&&g.to.p===p.p); if(p.on!==on){p.on=on;map.setFeatureState({source:'places',id:i},{on});} });

  let key='', feats=[], head=null, arc=null;
  if(g.k==='run' && g.r.pts.length>1){
    const r=g.r, p=progress(t,g), D=p*r.len; key='r'+r.i+':'+p;
    let j=1; while(j<r.d.length-1 && r.d[j]<D) j++;
    const seg=r.d[j]-r.d[j-1]||1, k=clamp((D-r.d[j-1])/seg);
    head=[lerp(r.pts[j-1][0],r.pts[j][0],k),lerp(r.pts[j-1][1],r.pts[j][1],k)];
    if(r.cut.has(j)) head=r.pts[j]; feats=[track(r,j,head)];
  } else if(g.k==='fly'){
    const k=ease(((t-g.a)/(g.b-g.a)-.24)/.5); key='f'+g.a+':'+k;
    if(k>0){ const n=Math.floor(k*(g.arc.length-1)); arc=[...g.arc.slice(0,n+1),along(g.arc,k)]; }
  }
  if(key!==liveKey){ liveKey=key;
    map.getSource('live').setData({type:'FeatureCollection',features:feats});
    map.getSource('head').setData(head?{type:'Feature',properties:{},geometry:{type:'Point',coordinates:head}}:EMPTY);
    map.getSource('arc').setData(arc?line(arc):EMPTY);
  }
}
function render(){
  const g=segAt(t);
  hud(t,g);
  if(!ready) return;
  if(!freeCam) map.jumpTo(camera(t,g));
  mapState(t,g);
}
function frame(now){
  if(playing){ t+=Math.min(.1,(now-last)/1000)*speed; if(t>=T){ t=T; setPlaying(false); } dirty=true; }
  last=now;
  if(dirty){ dirty=false; render(); }
  requestAnimationFrame(frame);
}

/* ---------- Map ---------- */
const RED='#ff3323';
async function start(){
  $('sub').textContent=`${N} runs, ${fmt(TOTAL.km)} km, ${PL.length} places`;
  buildEnd(); planCamera(); stars();
  let style;
  try{ const r=await fetch('https://tiles.openfreemap.org/styles/dark'); if(!r.ok) throw 0; style=await r.json(); if(!window.maplibregl) throw 0; }
  catch{ $('msg').textContent='The map could not load. Check your internet connection, then reload the page.'; return; }
  const paint={background:{'background-color':['interpolate',['linear'],['zoom'],6,'#141026',9,'#121823']},water:{'fill-color':['interpolate',['linear'],['zoom'],6,'#141026',9,'#0a1c30']},waterway:{'line-color':'#0a1c30'},landuse_park:{'fill-color':'#14251f'},landcover_wood:{'fill-color':'#14251f'},
    building:{'fill-color':'#18202d','fill-outline-color':'#1f2939'},road_area_pier:{'fill-color':'#121823'},road_pier:{'line-color':'#121823'},highway_path:{'line-color':'#253044'},
    highway_minor:{'line-color':'#253044'},highway_major_casing:{'line-color':'#36445c'},highway_major_inner:{'line-color':'#2f3b50'},highway_major_subtle:{'line-color':'#2f3b50'},
    highway_motorway_casing:{'line-color':'#46566f'},highway_motorway_inner:{'line-color':'#364359'},highway_motorway_subtle:{'line-color':'#36445c'},water_name:{'text-color':'#5f7da0','text-halo-color':'#0a1c30'}};
  for(const l of style.layers){ if(paint[l.id]) Object.assign(l.paint,paint[l.id]); if(l.id.startsWith('place_')) l.paint['text-color']='#a9b4c5'; if(l.id.startsWith('place_country')) l.layout['text-field']=['coalesce',['get','name:en'],['get','name_en'],['get','name']]; if(l.id.startsWith('highway_name')) l.paint['text-color']='#75839a'; }
  style.projection={type:'globe'};
  style.sky={'atmosphere-blend':['interpolate',['linear'],['zoom'],0,.9,5,.7,8,0]};
  map=new maplibregl.Map({container:'map',style,center:[0,20],zoom:1,attributionControl:false,fadeDuration:150,maxPitch:60,canvasContextAttributes:{antialias:true}});
  window.__map=map;
  map.addControl(new maplibregl.AttributionControl({compact:true,customAttribution:'Night lights: NASA GIBS. Runs: Strava'}),'bottom-right');
  map.on('load',()=>{
    const first=style.layers.find(l=>l.id==='boundary_state')?.id, lab=style.layers.find(l=>l.id.startsWith('place_'))?.id;
    map.addSource('night',{type:'raster',tileSize:256,maxzoom:8,tiles:['https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png']});
    map.addLayer({id:'night',type:'raster',source:'night',paint:{'raster-opacity':['interpolate',['linear'],['zoom'],6,1,9,0],'raster-brightness-min':.075,'raster-contrast':.05}},first);
    const on=(v)=>['case',['boolean',['feature-state','on'],false],v,0];
    map.addSource('runs',{type:'geojson',tolerance:.2,data:{type:'FeatureCollection',features:RUNS.filter(r=>r.pts.length>1).map(r=>({...track(r),id:r.i}))}});
    map.addSource('live',{type:'geojson',tolerance:.1,data:EMPTY}); map.addSource('head',{type:'geojson',data:EMPTY}); map.addSource('arc',{type:'geojson',data:EMPTY});
    map.addSource('arcs',{type:'geojson',data:{type:'FeatureCollection',features:flies.map((f,i)=>({...line(f.arc),id:i}))}});
    map.addSource('places',{type:'geojson',data:{type:'FeatureCollection',features:PL.map((p,i)=>({type:'Feature',id:i,properties:{name:p.p,o:i},geometry:{type:'Point',coordinates:p.at}}))}});
    const cap={'line-cap':'round','line-join':'round'}, w=(a,b)=>['interpolate',['linear'],['zoom'],10,a,15,b];
    const low=v=>['interpolate',['linear'],['zoom'],7.5,on(v),9.5,0];
    map.addLayer({id:'arcs',type:'line',source:'arcs',layout:cap,paint:{'line-color':'#fff','line-width':1.2,'line-opacity':low(.4)}},lab);
    map.addLayer({id:'arc',type:'line',source:'arc',layout:cap,paint:{'line-color':'#fff','line-width':2.2,'line-opacity':['interpolate',['linear'],['zoom'],7.5,.95,9.5,0]}},lab);
    map.addLayer({id:'runs-glow',type:'line',source:'runs',layout:cap,paint:{'line-color':RED,'line-width':w(5,12),'line-blur':w(4,10),'line-opacity':on(.09)}},lab);
    map.addLayer({id:'runs',type:'line',source:'runs',layout:cap,paint:{'line-color':RED,'line-width':w(1.3,3),'line-opacity':on(.5)}},lab);
    map.addLayer({id:'live-glow',type:'line',source:'live',layout:cap,paint:{'line-color':RED,'line-width':w(9,20),'line-blur':w(7,14),'line-opacity':.6}},lab);
    map.addLayer({id:'live',type:'line',source:'live',layout:cap,paint:{'line-color':'#ff5a4a','line-width':w(2.6,5)}},lab);
    map.addLayer({id:'head',type:'circle',source:'head',paint:{'circle-radius':6,'circle-color':'#fff','circle-stroke-color':RED,'circle-stroke-width':3}});
    map.addLayer({id:'places-glow',type:'circle',source:'places',paint:{'circle-radius':16,'circle-color':RED,'circle-blur':1,'circle-opacity':low(.8)}});
    map.addLayer({id:'places',type:'circle',source:'places',paint:{'circle-radius':4.5,'circle-color':RED,'circle-stroke-color':'#fff','circle-stroke-width':1.5,'circle-opacity':low(1),'circle-stroke-opacity':low(1)}});
    map.addLayer({id:'places-name',type:'symbol',source:'places',layout:{'text-field':['get','name'],'text-font':['Noto Sans Bold'],'text-size':15,'text-variable-anchor':['left','right','top','bottom'],'text-radial-offset':.8,'symbol-sort-key':['get','o']},
      paint:{'text-color':'#fff','text-halo-color':'#05080e','text-halo-width':1.6,'text-opacity':low(1)}});
    ready=true; dirty=true; render();
    let begun=false; const go=()=>{ if(begun) return; begun=true; $('msg').textContent=''; if(!matchMedia('(prefers-reduced-motion: reduce)').matches && t===0) setPlaying(true); };
    map.once('idle',go); setTimeout(go,5000); prefetch();
  });
  const grab=e=>{ if(e.originalEvent){ if(playing) setPlaying(false); freeCam=true; } };
  ['dragstart','zoomstart','rotatestart','pitchstart'].forEach(n=>map.on(n,grab));
}
// Warm the browser cache with street tiles for every stop, in travel order, so landings are sharp
async function prefetch(){
  const tpl=map.getSource('openmaptiles')?.tiles?.[0]; if(!tpl) return;
  const seen=new Set(), urls=[];
  for(const s of stays){ const {c,z}=camOf(s,s.a); for(let q=5;q<=Math.min(14,Math.floor(z));q++){ const n=2**q, x=Math.floor(mx(c[0])*n), y=Math.floor(my(c[1])*n), rx=q>=10?2:1;
    for(let i=-rx;i<=rx;i++) for(let j=-1;j<=1;j++){ const u=tpl.replace('{z}',q).replace('{x}',x+i).replace('{y}',y+j); if(!seen.has(u)){ seen.add(u); urls.push(u); } } } }
  const work=async()=>{ while(urls.length){ try{ await (await fetch(urls.shift(),{priority:'low'})).arrayBuffer(); }catch{} } };
  await Promise.all([work(),work(),work(),work()]);
  window.__viz.warm=seen.size;
}
function buildEnd(){
  const long=RUNS.reduce((m,r)=>r.km>m.km?r:m), h2=document.createElement('h2'), sm=document.createElement('small'), p=document.createElement('p'), tb=document.createElement('table');
  sm.textContent=' km'; h2.append(fmt(TOTAL.km),sm);
  p.textContent=`${N} runs, ${Math.floor(TOTAL.mv/3600)} hours, ${fmt(TOTAL.up)} m climbed. Longest: ${long.km.toFixed(1)} km on ${MON[+long.t.slice(5,7)-1]} ${long.t.slice(8,10)}.`;
  for(const q of PL){ const tr=tb.insertRow(); for(const v of [q.p,q.n+(q.n>1?' runs':' run'),fmt(Math.floor(+q.km.toFixed(1)))+'.'+q.km.toFixed(1).split('.')[1]+' km']) tr.insertCell().textContent=v; }
  $('end').append(h2,p,tb);
}
function stars(){
  const c=$('stars'), x=c.getContext('2d'); c.width=innerWidth; c.height=innerHeight; let s=7; const rnd=()=>(s=s*16807%2147483647)/2147483647;
  for(let i=0;i<innerWidth*innerHeight/4200;i++){ x.fillStyle=`rgba(215,228,255,${.15+rnd()*.6})`; const r=rnd()<.93?1:2; x.fillRect(rnd()*c.width,rnd()*c.height,r,r); }
}

/* ---------- Controls ---------- */
for(const v of [.5,1,2,4]){ const b=document.createElement('button'); b.textContent=v+'×'; b.setAttribute('aria-pressed',v===1); b.onclick=()=>{ speed=v; [...$('speeds').children].forEach(q=>q.setAttribute('aria-pressed',q===b)); }; $('speeds').append(b); }
$('play').onclick=()=>setPlaying(!playing);
$('restart').onclick=()=>{ t=0; setPlaying(true); };
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey) return;
  if(e.key===' '){ if(e.target.tagName==='BUTTON') return; e.preventDefault(); setPlaying(!playing); }
  else if((e.key==='ArrowRight'||e.key==='ArrowLeft') && !e.target.closest('#map')){ e.preventDefault(); step(e.key==='ArrowRight'?1:-1); }
  else if(e.key.toLowerCase()==='h') document.body.classList.toggle('clean');
});
addEventListener('resize',()=>{ planCamera(); stars(); dirty=true; });
window.__viz={seek:v=>{seek(v);setPlaying(false);render();},segs,T,flies,runSeg,state:()=>({t,playing,ready,freeCam})};
start(); requestAnimationFrame(frame);
