const L=[];const f=async(p,n=1)=>{for(let i=0;i<n;i++){const t=performance.now();try{const r=await fetch(p,{cache:"no-store"}),b=await r.arrayBuffer(),x=new TextDecoder().decode(b.slice(0,90)).replace(/[^\x20-\x7e]/g,"");L.push([p,r.status,Math.round(performance.now()-t)+"ms",(b.byteLength>>10)+"KB",r.headers.get("cf-cache-status"),r.ok?"":x].join(" "));if(r.ok)return b}catch(e){L.push(p+" BAD "+e)}}};
const J=(b)=>b&&JSON.parse(new TextDecoder().decode(b));
await f("/youtube-shorts.xml",2);await f("/api/storms/now",2);await f("/api/surface/fronts",3);await f("/api/surface/stations",5);
for(const a of [9,12,15,16,18])await f("/api/storms/al152017/"+a,3);
const M=Date.now(),k=(m)=>new Date(Math.floor(M/3e5)*3e5-m*6e4).toISOString().slice(0,16).replace(/\D/g,"");
for(const m of [10,15,20,25,30,35,40])await f("/api/flashes/"+k(m),3);
for(const m of ["hrrr","gfs","ecmwf"]){const j=J(await f(`/api/model/${m}/latest`,2));if(!j)continue;const h=m==="hrrr"?6:24;await f(`/api/model/${m}/${j.run}/temp/${h}`,3);await f(`/api/model/${m}/${j.run}/lines-mslp/${h}`,2)}
await f("/api/surface/stations");await f("/api/storms/al152017/16");
o.textContent=L.join("\n")+"\nDONE";
