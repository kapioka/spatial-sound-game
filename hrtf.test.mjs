import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {createHash} from 'node:crypto';
import {models,positions,taps} from './hrtf-data.mjs';
import {directionIndex,decodeProfile,resampleIR,makeIR,attenuation,measuredGraph} from './hrtf.mjs';
import {polar,azimuth,elevation} from './core.mjs';import {soundPosition} from './audio.mjs';
const bufferOf=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
const dataOf=m=>decodeProfile(bufferOf(fs.readFileSync(new URL(m.file,import.meta.url))),m);
const degreeDiff=(a,b)=>Math.abs((a-b+540)%360-180);
test('measured source positions, yaw and elevation use SOFA left-positive',()=>{
 assert.deepEqual(positions[directionIndex({x:0,y:0,z:-2.8},0)],[0,0]);
 assert.deepEqual(positions[directionIndex({x:-2.8,y:0,z:0},0)],[90,0]);
 assert.deepEqual(positions[directionIndex({x:2.8,y:0,z:0},0)],[270,0]);
 assert.deepEqual(positions[directionIndex({x:0,y:0,z:2.8},0)],[180,0]);
 assert.deepEqual(positions[directionIndex({x:0,y:0,z:-2.8},30)],[30,0]);
 assert.equal(positions[directionIndex({x:0,y:2,z:0},0)][1],90);
});
test('all basic directions and both height options are within 9 degrees of measured point',()=>{
 for(const mode of ['real','enhanced'])for(let az=0;az<360;az+=45)for(const h of [-1.65,0,1.65])for(const yaw of [-30,0,30]){
  const p=soundPosition(polar(az,2.8,h),mode);
  const [a,e]=positions[directionIndex(p,yaw)];
  assert.ok(degreeDiff(a,360-azimuth(p)+yaw)<=9);assert.ok(Math.abs(e-elevation(p))<=6);
 }
});
test('three file hashes and dimensions are exact; side responses favour near ear',()=>{
 for(const m of models){const b=fs.readFileSync(new URL(m.file,import.meta.url));assert.equal(b.length,440*2*256*2);assert.equal(createHash('sha256').update(b).digest('hex'),m.sha256);const d=dataOf(m);assert.equal(d.length,440*2*taps);assert.ok(d.every(Number.isFinite));assert.throws(()=>decodeProfile(new ArrayBuffer(2),m));
  for(const [p,ear] of [[{x:-2.8,y:0,z:0},0],[{x:2.8,y:0,z:0},1]]){
   const idx=directionIndex(p);const rms=ch=>d.subarray((idx*2+ch)*taps,(idx*2+ch+1)*taps).reduce((sum,a)=>sum+a*a,0);
   assert.ok(rms(ear)>rms(1-ear));
  }
 }
});
test('resample IR preserves pulse delay and roughly DC gain at 48 and 96 kHz',()=>{
 const inIR=new Float32Array(256);inIR[80]=1;
 for(const fs of [44100,48000,96000]){const out=resampleIR(inIR,fs);const max=out.reduce((i,x,j)=>x>out[i]?j:i,0);assert.ok(Math.abs(max/fs-80/44100)<1/fs);assert.ok(Math.abs(out.reduce((a,b)=>a+b,0)-1)<.05);}
});
const node=()=>({connect(){},disconnect(){this.disconnected=true}});
const param=()=>({value:0,setValueAtTime(x){this.value=x},linearRampToValueAtTime(x){this.value=x},cancelScheduledValues(){},cancelAndHoldAtTime(){}});
test('custom measured graph uses stereo convolution (no automatic normalization), original master and distance, safe yaw changes',()=>{
 const cons=[];const buffers=[];
 const ctx={sampleRate:48000,currentTime:0,createBufferSource(){return node()},createBiquadFilter(){return {...node(),frequency:param()}},createGain(){return {...node(),gain:param()}},createConvolver(){const o={...node(),normalize:true};cons.push(o);return o},createBuffer(c,n,s){assert.equal(c,2);assert.equal(s,48000);const x=Array.from({length:c},()=>new Float32Array(n));const b={getChannelData:i=>x[i]};buffers.push(x);return b}};
 const p={x:0,y:1.65,z:-2.8};assert.ok(Math.abs(attenuation(soundPosition(p,'enhanced'))-attenuation(p))<1e-12);const d=dataOf(models[0]);
 const g=measuredGraph(ctx,{},node(),p,'real',d,0);assert.equal(cons.length,1);assert.equal(cons[0].normalize,false);assert.ok(buffers[0][0].some(x=>x!==0));assert.ok(buffers[0][1].some(x=>x!==0));
 g.panner.setYaw(30);assert.equal(cons.length,2);g.panner.setYaw(30);assert.equal(cons.length,2);g.panner.disconnect();assert.equal(cons.every(x=>x.disconnected),true);g.panner.setYaw(-30);assert.equal(cons.length,2);
});
