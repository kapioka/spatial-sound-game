import {MAX_R,MAX_Y} from "./core.mjs";
export function soundPosition(p,mode="enhanced"){
 if(mode!=="enhanced")return {...p};
 const d=Math.hypot(p.x,p.y,p.z),q=Math.hypot(p.x,2*p.y,p.z);
 const k=q?d/q:1;
 return {x:p.x*k,y:2*p.y*k,z:p.z*k};
}
export function listenerForward(deg){
 const a=Math.max(-30,Math.min(30,deg))*Math.PI/180;
 return {x:Math.sin(a),y:0,z:-Math.cos(a)};
}
export function setListenerYaw(ctx,deg,immediate=false){
 const l=ctx.listener,p=listenerForward(deg);
 if(l.forwardX){
 for(const [name,v] of [["forwardX",p.x],["forwardY",p.y],["forwardZ",p.z]]){
 const a=l[name];
 if(!immediate&&a.cancelScheduledValues&&a.setTargetAtTime){a.cancelScheduledValues(ctx.currentTime);a.setTargetAtTime(v,ctx.currentTime,.04)}
 else {a.cancelScheduledValues?.(ctx.currentTime);a.value=v}
 }
 }else l.setOrientation(p.x,p.y,p.z,0,1,0);
}
export function spatialGraph(ctx,buffer,master,p,mode){
 const position=soundPosition(p,mode);
 const source=ctx.createBufferSource(),panner=ctx.createPanner(),filter=ctx.createBiquadFilter();
 panner.panningModel="HRTF";panner.distanceModel="inverse";panner.refDistance=1.2;panner.maxDistance=MAX_R+MAX_Y;panner.rolloffFactor=1;
 if(panner.panningModel!=="HRTF")throw Error("HRTF立体音響が利用できません");
 if(panner.positionX){panner.positionX.value=position.x;panner.positionY.value=position.y;panner.positionZ.value=position.z;}else panner.setPosition(position.x,position.y,position.z);
 filter.type="highpass";filter.frequency.value=280;source.buffer=buffer;source.loop=true;source.connect(filter);filter.connect(panner);panner.connect(master);
 return {source,panner,filter};
}
