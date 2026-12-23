import {positions,models,taps,sampleRate} from './hrtf-data.mjs';
import {soundPosition} from './audio.mjs';
import {MAX_R,MAX_Y} from './core.mjs';

const radians=a=>a*Math.PI/180;
const unit=(az,el)=>[Math.cos(el)*Math.cos(az),Math.cos(el)*Math.sin(az),Math.sin(el)];
const dirs=positions.map(([az,el])=>unit(radians(az),radians(el)));
const cache=new Map();

// SOFA front +X, left +Y, up +Z; WebAudio front -Z, right +X, up +Y.
export function directionIndex(p,yaw=0){
 const az=Math.atan2(-p.x,-p.z)+radians(yaw);
 const el=Math.atan2(p.y,Math.hypot(p.x,p.z));
 const u=unit(az,el);
 let idx=0,best=-Infinity;
 for(let i=0;i<dirs.length;i++){
  const a=dirs[i],d=a[0]*u[0]+a[1]*u[1]+a[2]*u[2];
  if(d>best){best=d;idx=i}
 }
 return idx;
}
export function decodeProfile(bytes,meta){
 if(!(bytes instanceof ArrayBuffer)||bytes.byteLength!==positions.length*2*taps*2||!Number.isFinite(meta.scale)||meta.scale<=0)throw Error('耳モデルのデータが不正です');
 const v=new DataView(bytes),out=new Float32Array(bytes.byteLength/2);
 for(let i=0;i<out.length;i++)out[i]=v.getInt16(i*2,true)*meta.scale;
 return out;
}
export async function loadProfile(id){
 const m=models.find(m=>m.id===id);
 if(!m)throw Error('耳モデルが見つかりません');
 if(!cache.has(id)){
  const request=(async()=>{
   const r=await fetch(new URL(m.file,import.meta.url));
   if(!r.ok)throw Error('耳モデルを読み込めません（HTTP '+r.status+'）');
   const b=await r.arrayBuffer();
   if(globalThis.crypto?.subtle){
    const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
    if(digest!==m.sha256)throw Error('耳モデルのデータが一致しません');
   }
   return decodeProfile(b,m);
  })();
  cache.set(id,request);
  request.catch(()=>{if(cache.get(id)===request)cache.delete(id)});
 }
 return cache.get(id);
}
const sinc=x=>Math.abs(x)<1e-10?1:Math.sin(Math.PI*x)/(Math.PI*x);
// Windowed-sinc resampling preserves relative arrival times and near-DC gain.
export function resampleIR(input,rate){
 if(rate===sampleRate)return new Float32Array(input);
 const ratio=sampleRate/rate,cut=Math.min(1,rate/sampleRate),out=new Float32Array(Math.ceil(input.length/ratio));
 const radius=16;
 for(let i=0;i<out.length;i++){
  const p=i*ratio;let sum=0;
  for(let j=Math.max(0,Math.floor(p)-radius+1);j<=Math.min(input.length-1,Math.floor(p)+radius);j++){
   const d=p-j;if(Math.abs(d)<radius)sum+=input[j]*cut*sinc(d*cut)*(.5+.5*Math.cos(Math.PI*d/radius));
  }
  out[i]=sum*ratio;
 }
 return out;
}
export function makeIR(ctx,data,index){
 const l=resampleIR(data.subarray(index*2*taps,(index*2+1)*taps),ctx.sampleRate);
 const r=resampleIR(data.subarray((index*2+1)*taps,(index*2+2)*taps),ctx.sampleRate);
 const b=ctx.createBuffer(2,l.length,ctx.sampleRate);
 b.getChannelData(0).set(l);b.getChannelData(1).set(r);return b;
}
export function attenuation(p){return 1.2/Math.max(1.2,Math.min(MAX_R+MAX_Y,Math.hypot(p.x,p.y,p.z)))}
export function measuredGraph(ctx,buffer,master,target,mode,data,initialYaw){
 const p=soundPosition(target,mode),source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),distance=ctx.createGain();
 source.buffer=buffer;source.loop=true;filter.type='highpass';filter.frequency.value=280;
 distance.gain.value=attenuation(p);source.connect(filter);distance.connect(master);
 let current=null,closed=false;const live=new Set();
 function dispose(node){try{filter.disconnect(node.conv)}catch{}try{node.conv.disconnect()}catch{}try{node.gain.disconnect()}catch{}live.delete(node)}
 function setYaw(yaw){
  if(closed)return;
  const index=directionIndex(p,yaw);
  if(current?.index===index)return;
  const conv=ctx.createConvolver(),gain=ctx.createGain();
  conv.normalize=false;conv.buffer=makeIR(ctx,data,index);
  const next={index,conv,gain};
  const now=ctx.currentTime,fade=.05;
  gain.gain.value=current?0:1;
  filter.connect(conv);conv.connect(gain);gain.connect(distance);live.add(next);
  if(current){
   const old=current;gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(1,now+fade);
   if(old.gain.gain.cancelAndHoldAtTime)old.gain.gain.cancelAndHoldAtTime(now);
   else{const held=old.gain.gain.value;old.gain.gain.cancelScheduledValues(now);old.gain.gain.setValueAtTime(held,now)}
   old.gain.gain.linearRampToValueAtTime(0,now+fade);
   setTimeout(()=>dispose(old),120);
  }
  current=next;
 }
 const panner={disconnect(){if(closed)return;closed=true;for(const n of live)dispose(n);distance.disconnect()},setYaw};
 setYaw(initialYaw);return {source,filter,panner};
}
