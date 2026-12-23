import test from "node:test";import assert from "node:assert/strict";
test("mock game integration 10 rounds, orientation reset, sample loops and real coordinates",async()=>{
 const els=new Map();const el=id=>{if(!els.has(id)){const obj={id,value:id==="mode"?"easy":id==="soundMode"?"real":id==="hrtfModel"?"standard":20,selectedOptions:[{textContent:"標準"}],hidden:id==="game",style:{},classList:{toggle(){}},listeners:{},attrs:{},addEventListener(n,f){this.listeners[n]=f},setAttribute(n,v){this.attrs[n]=v},scrollIntoView(){},querySelectorAll(){return this.buttons||[]}};if(id.endsWith("Yaw"))obj.buttons=[-30,0,30].map(y=>({dataset:{yaw:String(y)},attrs:{},setAttribute(n,v){this.attrs[n]=v}}));els.set(id,obj)}return els.get(id)};
 const click=(id,dataset)=>el(id).listeners.click({target:{closest(){return{dataset}}}});
 globalThis.document={getElementById:el,addEventListener(){},hidden:false};
 let lastSource,lastPanner,listener;
 const param=()=>({value:0,setTargetAtTime(v){this.value=v},cancelScheduledValues(){}});
 const node=()=>({connect(){},disconnect(){}});
 class Audio{constructor(){this.state="running";this.sampleRate=1000;this.currentTime=0;this.destination={};listener=this.listener={positionX:param(),positionY:param(),positionZ:param(),forwardX:param(),forwardY:param(),forwardZ:param(),upX:param(),upY:param(),upZ:param()}}
 createGain(){return {...node(),gain:param()}}createBuffer(ch,n,s){return{duration:n/s,getChannelData(){return new Float32Array(n)}}}
 createBufferSource(){return lastSource={...node(),start(...args){this.args=args},stop(){}}}
 createPanner(){return lastPanner={...node(),positionX:param(),positionY:param(),positionZ:param()}}
 createBiquadFilter(){return {...node(),frequency:param()}}}
 globalThis.window={AudioContext:Audio,addEventListener(){}};
 const random=Math.random;Math.random=()=>.5;
 try{await import("./game.mjs");click("setupYaw",{yaw:"30"});assert.equal(el("setupYaw").buttons[2].attrs["aria-pressed"],"true");await el("start").listeners.click();assert.equal(el("round").textContent,"1 / 10");assert.equal(lastSource.args[2],3.3);assert.equal(lastPanner.positionY.value,0);assert.ok(Math.abs(lastPanner.positionZ.value-2.8)<1e-8);
 click("gameYaw",{yaw:"-30"});assert.equal(el("headArrow").attrs.transform,"rotate(-30 160 160)");assert.ok(listener.forwardX.value<0);
 for(let i=1;i<=10;i++){click("directionKeys",{angle:"180"});click("heightKeys",{height:"0"});click("submit",{});assert.equal(el("points").textContent,100);click("next",{});await Promise.resolve();}
 assert.equal(el("finalScore").textContent,1000);assert.equal(el("gameYaw").buttons[1].attrs["aria-pressed"],"true");
 click("restart",{});assert.equal(el("setup").hidden,false)}finally{Math.random=random;delete globalThis.document;delete globalThis.window}
});
