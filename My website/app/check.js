import {again} from "./again.js";import {FIELDS,hoursOf} from "./fields.js";
const C={},bad=[],T=[];let sz=0;const f=async(p)=>{const g=p.split("/").slice(2,4).join("/");C[g]??={ok:0,bad:0};const t=performance.now();try{const r=await again(p,{cache:"no-store"}),b=await r.arrayBuffer();sz+=b.byteLength;T.push(performance.now()-t);if(r.ok)C[g].ok++;else{C[g].bad++;bad.push(p+" "+r.status+" "+new TextDecoder().decode(b.slice(0,100)).replace(/\s+/g," "))}return r.ok&&b}catch(e){C[g].bad++;bad.push(p+e)}};
const J=(b)=>JSON.parse(new TextDecoder().decode(b)),Q=[];
const M=Date.now(),k=(m)=>new Date(Math.floor(M/3e5)*3e5-m*6e4).toISOString().slice(0,16).replace(/\D/g,"");
const fl=[];for(const m of [10,30,60]){const j=J(await f("/api/flashes/"+k(m)));fl.push(j.files+"files/"+j.all.length)}
for(let m=5;m<=120;m+=5)Q.push("/api/flashes/"+k(m));for(let a=8;a<=20;a++)Q.push("/api/storms/al152017/"+a);
for(const m of ["hrrr","gfs","ecmwf"]){const run=J(await f(`/api/model/${m}/latest`)).run;for(const n of Object.keys(FIELDS).filter(n=>FIELDS[n].models.includes(m)).slice(3,8))for(const h of hoursOf(m,n).slice(0,24))Q.push(`/api/model/${m}/${run}/${n}/${h}`)}
const total=Q.length;await Promise.all([1,2,3,4].map(async()=>{while(Q.length)await f(Q.shift())}));
const v=await f("/youtube-shorts.xml");T.sort((a,b)=>a-b);
o.textContent=[`asked ${total}`,JSON.stringify(C),`lightning ${fl}`,`median ${T[T.length>>1]|0}ms slowest ${T.at(-1)|0}ms total ${(sz/1048576).toFixed(1)}MB`,`videos ${v?v.byteLength:"no"}`,...bad.slice(0,25)].join("\n")+"\nDONE";
