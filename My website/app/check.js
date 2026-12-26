import * as W from "./map.js";import {rain,motion,wetness,N} from "./nowcast.js";
const say=(t)=>o.textContent=t;const cands=[];
// where is it raining now? look at a grid of boxes
for(let lon=-122;lon<=-70;lon+=5)for(let lat=27;lat<=48;lat+=3.5)cands.push([lon,lat]);cands.push([-66.3,18.3],[-97.7,26.2]);
const boxes=[];const Q=[...cands];
await Promise.all([1,2,3,4].map(async()=>{while(Q.length&&boxes.length<14){const p=Q.splice(Math.random()*Q.length|0,1)[0];try{const f=await W.radarNear(p,60);if(!f)continue;const n=f.at(-1).dbz.reduce((a,v)=>a+(v>=20),0);if(n>900)boxes.push({p,f,n})}catch(e){}}}));
say("boxes "+boxes.length);
const shift=(f,ox,oy)=>{const g=new Float32Array(N*N).fill(-10);for(let y=0;y<N;y++){const Y=y+oy;if(Y<0||Y>=N)continue;for(let x=0;x<N;x++){const X=x+ox;if(X>=0&&X<N)g[y*N+x]=f[Y*N+X]}}return g};
const S={};const add=(k,p,t)=>{const s=S[k]??=[0,0,0,0];s[p?(t?0:1):(t?2:3)]++};const info=[],starts=[];
for(const b of boxes){try{
 const later=[...await W.radarNear(b.p,30),...await W.radarNear(b.p,0)],T0=b.f.at(-1).t,v=motion(b.f);
 info.push(`${b.p} wet${b.n} ${v?`${(Math.hypot(v.x,v.y)*37.3).toFixed(0)}mph to ${((Math.atan2(v.x,-v.y)*57.3+360)%360).toFixed(0)} sure ${v.sure.toFixed(2)}`:"no motion"}`);
 for(let oy=-40;oy<=40;oy+=20)for(let ox=-40;ox<=40;ox+=20){const fr=b.f.map(f=>({t:f.t,dbz:shift(f.dbz,ox,oy)})),r=rain(fr,T0),c=N/2;if(!r.moving)continue;
  const now=wetness(fr.at(-1).dbz,c,c,2).share>.4;let first=null;
  for(const f of later){const m=Math.round((f.t-T0)/6e4),lead=Math.round(m/10)*10;if(lead<5)continue;const t=wetness(f.dbz,c+ox,c+oy,3).share>.4,on=r.start!==undefined&&m>=r.start&&(r.end===null||m<r.end);add("model"+lead,on,t);add("same"+lead,now,t);if(t&&first===null)first=m}
  if(!now&&r.state==="soon")starts.push([r.start,first]);
 }}catch(e){info.push(b.p+" "+e)}
 await new Promise(r=>setTimeout(r));}
const sc=([h,f,m,n])=>`hit ${h} false ${f} miss ${m} dry ${n} | right ${(100*(h+n)/(h+f+m+n)).toFixed(0)}% CSI ${(h/(h+f+m)).toFixed(2)}`;
say(info.join("\n")+"\n"+Object.keys(S).sort((a,b)=>a.localeCompare(b,"en",{numeric:true})).map(k=>k+" "+sc(S[k])).join("\n")+"\nstarts [said,really] "+JSON.stringify(starts)+"\nDONE");
