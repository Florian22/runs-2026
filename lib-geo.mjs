import fs from 'fs';
export const load=()=>JSON.parse(fs.readFileSync('docs/data.js','utf8').replace(/^window.RUNS = /,'').replace(/;\s*$/,''));
export function decode(s){let i=0,la=0,lo=0;const o=[];const n=()=>{let b=0,h=0,c;do{c=s.charCodeAt(i++)-63;b|=(c&31)<<h;h+=5}while(c>=32);return b&1?~(b>>1):b>>1};while(i<s.length){la+=n();lo+=n();o.push([la/1e5,lo/1e5])}return o}
export function encode(p){let a=0,b=0,s='';const e=v=>{v=v<0?~(v<<1):v<<1;while(v>=32){s+=String.fromCharCode((32|(v&31))+63);v>>=5}s+=String.fromCharCode(v+63)};for(const q of p){const x=Math.round(q[0]*1e5),y=Math.round(q[1]*1e5);e(x-a);e(y-b);a=x;b=y}return s}
const K=111195;
export const xy=(p,o)=>[(p[1]-o[1])*K*Math.cos(o[0]*Math.PI/180),(p[0]-o[0])*K];
export const dist=(a,b)=>Math.hypot(...xy(a,b));
export function segDist(a,b,o){const [x,y]=xy(a,o),[u,v]=xy(b,o),dx=u-x,dy=v-y,l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,-(x*dx+y*dy)/l)):0;return Math.hypot(x+t*dx,y+t*dy)}
export function clusters(){const cl=[];for(const r of load()){if(!r.g)continue;const p=decode(r.g);[p[0],p.at(-1)].forEach((q,e)=>{let c=cl.find(c=>dist(q,c.c)<250);if(!c)cl.push(c={c:q,pts:[],p:r.p,s:0,e:0});c.pts.push(q);c[e?'e':'s']++;c.c=[0,1].map(k=>c.pts.reduce((a,b)=>a+b[k],0)/c.pts.length)})}return cl}
