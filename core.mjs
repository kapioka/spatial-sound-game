export const MAX_R=4, MAX_Y=2.4, RING=2.8, ROUNDS=10;
const degrees=a=>a*180/Math.PI;
export const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
export function azimuth(p){return (degrees(Math.atan2(p.x,-p.z))+360)%360}
export function elevation(p){return degrees(Math.atan2(p.y,Math.hypot(p.x,p.z)))}
export function angleError(a,b){return Math.abs(((a-b+540)%360)-180)}
export function polar(deg,r,y=0){const q=deg*Math.PI/180;return {x:r*Math.sin(q),y,z:-r*Math.cos(q)}}
export function randomTarget(mode,rng=Math.random){
 const deg=mode==="easy"?45*Math.floor(rng()*8):360*rng();
 const radius=mode==="easy"?RING:1.45+2.45*rng();
 const y=mode==="easy"?[-1.65,0,1.65][Math.floor(rng()*3)]:-MAX_Y+2*MAX_Y*rng();
 return polar(deg,radius,y);
}
export function topPick(x,z,mode){
 let r=Math.hypot(x,z);if(r<0.12)return null;
 let a=azimuth({x,z});if(mode==="easy")return polar((Math.round(a/45)*45)%360,RING);
 return polar(a,clamp(r,0.9,MAX_R));
}
export function heightPick(y,mode){return mode==="easy"?clamp(Math.round(y/1.65),-1,1)*1.65:clamp(y,-MAX_Y,MAX_Y)}
export function score(target,guess,mode){
 const ang=angleError(azimuth(target),azimuth(guess)),height=Math.abs(target.y-guess.y);
 const dist=Math.abs(Math.hypot(target.x,target.z)-Math.hypot(guess.x,guess.z));
 const directionPts=clamp(1-ang/120,0,1)*(mode==="easy"?60:45);
 const heightPts=clamp(1-height/(mode==="easy"?3.3:4.8),0,1)*40;
 const distancePts=mode==="easy"?0:clamp(1-dist/2.7,0,1)*15;
 const horizontal=Math.hypot(target.x-guess.x,target.z-guess.z);
 return {points:Math.round(directionPts+heightPts+distancePts),angle:ang,height,distance:dist,horizontal,spatial:Math.hypot(horizontal,height),directionPts:Math.round(directionPts),heightPts:Math.round(heightPts),distancePts:Math.round(distancePts)};
}
export function formatDirection(p){const names=["前","右前","右","右後","後","左後","左","左前"];return names[Math.round(azimuth(p)/45)%8]}
