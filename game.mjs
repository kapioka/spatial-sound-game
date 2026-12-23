import {MAX_R,MAX_Y,RING,ROUNDS,clamp,azimuth,polar,randomTarget,topPick,heightPick,score,formatDirection} from "./core.mjs";
import {setListenerYaw,spatialGraph} from "./audio.mjs";
import {loadProfile, measuredGraph} from "./hrtf.mjs";
const $=id=>document.getElementById(id);let context,master,buffer,active=null,serial=0,mode="easy",target=null,guessTop=null,guessY=null,history=[],plays=0,answered=false,round=0,playing=false,yaw=0,activeSpatial=null;
const practice={left:{x:-2.8,y:0,z:0},right:{x:2.8,y:0,z:0},front:{x:0,y:0,z:-2.8},back:{x:0,y:0,z:2.8},up:{x:0,y:1.65,z:-2.8},down:{x:0,y:-1.65,z:-2.8}};
function turnHead(deg,immediate=false){
 yaw=Math.max(-30,Math.min(30,deg));
 if(context)setListenerYaw(context,yaw,immediate);
 if(activeSpatial?.setYaw)activeSpatial.setYaw(yaw);
 for(const id of ["setupYaw","gameYaw"]){
 for(const b of $(id).querySelectorAll("button"))b.setAttribute("aria-pressed",String(Number(b.dataset.yaw)===yaw));
 }
 $("headArrow").setAttribute("transform","rotate("+yaw+" 160 160)");
 $("setupArrow").setAttribute("transform","rotate("+yaw+" 20 20)");
}
function stopAudio(){serial++;const wasPlaying=playing;if(active){try{active.stop()}catch{}active=null}activeSpatial=null;playing=false;setReplay();if(wasPlaying&&!$("game").hidden)$("gameStatus").textContent=answered?"正解を2つの図で確認しましょう。":"音声を停止しました。聞き直せます。"}
function setReplay(){ $("playIcon").textContent=playing?"●":"▶";$("playLabel").textContent=playing?"再生中・押すと停止":answered?"正解の音を聞き直す":"音を鳴らす"; }
async function ensureAudio(){
 if(!context){const C=window.AudioContext||window.webkitAudioContext;if(!C)throw new Error("このブラウザはWeb Audioに対応していません");
 context=new C();master=context.createGain();master.gain.value=Number($("volume").value)/100;master.connect(context.destination);
 const l=context.listener; if(l.positionX){l.positionX.value=0;l.positionY.value=0;l.positionZ.value=0;l.forwardX.value=0;l.forwardY.value=0;l.forwardZ.value=-1;l.upX.value=0;l.upY.value=1;l.upZ.value=0}
 else{l.setPosition(0,0,0);l.setOrientation(0,0,-1,0,1,0)}
 setListenerYaw(context,yaw,true);buffer=makeSample(context);
 }
 if(context.state!=="running")await context.resume();if(context.state!=="running")throw new Error("音声を開始できません。端末の音声設定を確認してください");
}
function makeSample(ctx){
 const seconds=1.65,n=Math.ceil(ctx.sampleRate*seconds),b=ctx.createBuffer(1,n,ctx.sampleRate),a=b.getChannelData(0);
 // Three broadband pulses. Same signal for every position so pitch cannot give away height.
 let slow=0,prev=0,seed=1771;
 for(let i=0;i<n;i++){seed=(Math.imul(1664525,seed)+1013904223)>>>0;const white=seed/4294967296*2-1;slow=.965*slow+.035*white;const bright=white-.25*prev;prev=white;
 const t=i/ctx.sampleRate,phase=t%0.55;const envelope=phase<.38?Math.min(1,phase/.025)*Math.min(1,(.38-phase)/.055):0;
 a[i]=envelope*(.15*bright+.13*slow+.045*Math.sin(2*Math.PI*760*t));
 }return b;
}
async function playAt(p,game=false){
 stopAudio();const token=serial;
 try{await ensureAudio();if(token!==serial)return;
 const model=$("hrtfModel").value;let data;
 if(model!=="standard"){$(game?"gameStatus":"audioStatus").textContent="耳モデルを読み込み中…";data=await loadProfile(model);if(token!==serial)return;}
 const {source,panner,filter}=model==="standard"?spatialGraph(context,buffer,master,p,$("soundMode").value):measuredGraph(context,buffer,master,p,$("soundMode").value,data,yaw);
 active=source;activeSpatial=panner;playing=true;setReplay();
 source.onended=()=>{try{source.disconnect();filter.disconnect();panner.disconnect()}catch{}if(active===source){active=null;activeSpatial=null;playing=false;setReplay();$(game?"gameStatus":"audioStatus").textContent=game?"再生終了。聞き直しできます。":"練習音の再生終了。"}};
 source.start(0,0,buffer.duration*2);if(game){plays++;$("plays").textContent=plays;$("gameStatus").textContent="HRTFステレオ音声を再生中";}else $("audioStatus").textContent="練習音を再生しました";
 }catch(err){if(token===serial){playing=false;setReplay();$(game?"gameStatus":"audioStatus").textContent=err.message||"音声を再生できません";}}
}
function svgPos(x,z){return {cx:160+27*x,cy:160+27*z}}
function sidePos(z,y){return {cx:160-27*z,cy:160-45*y}}
function mark(el,point,cls){if(!point){el.innerHTML="";return}const {cx,cy}=point;el.innerHTML='<circle cx="'+cx+'" cy="'+cy+'" r="'+(cls==="markanswer"?12:7)+'" class="'+cls+'"/><circle cx="'+cx+'" cy="'+cy+'" r="3" fill="#0b1720"/>'}
function mapPoint(svg,event){const p=svg.createSVGPoint();p.x=event.clientX;p.y=event.clientY;return p.matrixTransform(svg.getScreenCTM().inverse())}
function selectTop(x,z){if(answered||!target)return;const p=topPick(x,z,mode);if(p){guessTop=p;renderGuess()}}
function selectY(y){if(answered||!target)return;guessY=heightPick(y,mode);renderGuess()}
function renderGuess(){
 mark($("topGuess"),guessTop?svgPos(guessTop.x,guessTop.z):null,"markguess");
 mark($("sideGuess"),guessY===null?null:sidePos(guessTop?.z??0,guessY),"markguess");
 $("topBadge").textContent=guessTop?formatDirection(guessTop)+(mode==="hard"?" "+Math.hypot(guessTop.x,guessTop.z).toFixed(1)+"m":""):"未選択";
 $("sideBadge").textContent=guessY===null?"未選択":guessY>0.03?"上 "+guessY.toFixed(1)+"m":guessY<-.03?"下 "+Math.abs(guessY).toFixed(1)+"m":"同じ高さ";
 $("topBadge").classList.toggle("selected",!!guessTop);$("sideBadge").classList.toggle("selected",guessY!==null);
 $("submit").disabled=!guessTop||guessY===null||answered;
}
function setGameControls(disabled){for(const b of [...$("directionKeys").querySelectorAll("button"),...$("heightKeys").querySelectorAll("button")])b.disabled=disabled}
function nextRound(){
 stopAudio();turnHead(0,true);round++;target=randomTarget(mode);guessTop=null;guessY=null;answered=false;plays=0;
 $("round").textContent=round+" / "+ROUNDS;$("plays").textContent="0";$("feedback").hidden=true;$("replay").disabled=false;$("submit").hidden=false;
 $("topAnswer").innerHTML="";$("sideAnswer").innerHTML="";$("gameStatus").textContent="再生ボタンで音を聞いてください";
 setGameControls(false);renderGuess();
}
async function start(){
 try{await ensureAudio()}catch(e){$("audioStatus").textContent=e.message;return}
 mode=$("mode").value;$("gameModel").textContent=$("hrtfModel").selectedOptions[0]?.textContent||$("hrtfModel").value;history=[];round=0;$("total").textContent="0";$("setup").hidden=true;$("summary").hidden=true;$("game").hidden=false;$("guideRing").style.display=mode==="easy"?"":"none";
 $("directionKeys").hidden=mode!=="easy";$("heightKeys").hidden=mode!=="easy";nextRound();$("game").scrollIntoView({block:"start"});await playAt(target,true);
}
function submit(){
 if(!target||answered||!guessTop||guessY===null)return;
 stopAudio();answered=true;const guess={...guessTop,y:guessY},s=score(target,guess,mode);history.push(s);$("total").textContent=history.reduce((a,b)=>a+b.points,0);
 mark($("topAnswer"),svgPos(target.x,target.z),"markanswer");mark($("sideAnswer"),sidePos(target.z,target.y),"markanswer");
 $("points").textContent=s.points;$("angleError").textContent=s.angle.toFixed(0)+"°";$("heightError").textContent=s.height.toFixed(1)+" m";$("horizontalError").textContent=s.horizontal.toFixed(1)+" m";
 const vertical=Math.abs(target.y)<.05?"同じ高さ":(target.y>0?"上 ":"下 ")+Math.abs(target.y).toFixed(1)+"m";
 $("resultText").textContent="正解："+formatDirection(target)+"・"+vertical+(mode==="hard"?"・距離 "+Math.hypot(target.x,target.z).toFixed(1)+"m":"")+"。黄色が正解、緑が予想です。";
 $("gameStatus").textContent="正解を2つの図で確認しましょう。";$("feedback").hidden=false;$("submit").hidden=true;$("replay").disabled=false;$("playLabel").textContent="正解の音を聞き直す";
 $("next").textContent=round===ROUNDS?"最終結果を見る":"次の問題";setGameControls(true);renderGuess();$("feedback").scrollIntoView({behavior:"smooth",block:"nearest"});
}
function finish(){
 stopAudio();$("game").hidden=true;$("summary").hidden=false;
 const pts=history.reduce((a,b)=>a+b.points,0);
 $("finalScore").textContent=pts;$("finalText").textContent="平均方角誤差 "+(history.reduce((a,b)=>a+b.angle,0)/history.length).toFixed(1)+"° ／ 平均高さ誤差 "+(history.reduce((a,b)=>a+b.height,0)/history.length).toFixed(2)+"m";
 $("history").innerHTML=history.map((s,i)=>'<div class="historyRow"><span>第'+(i+1)+'問</span><div class="historyBar"><div style="width:'+s.points+'%"></div></div><strong>'+s.points+'点</strong></div>').join("");
 $("summary").scrollIntoView({block:"start"});
}
function reset(){stopAudio();turnHead(0,true);target=null;answered=false;$("game").hidden=true;$("summary").hidden=true;$("setup").hidden=false;$("setup").scrollIntoView({block:"start"});}
function syncVolume(value){$("volume").value=value;$("gameVolume").value=value;$("volLabel").textContent=value+"%";$("gameVolLabel").textContent=value+"%";if(master)master.gain.setTargetAtTime(Number(value)/100,context.currentTime,.025)}
for(const id of ["setupYaw","gameYaw"])$(id).addEventListener("click",e=>{const b=e.target.closest("button[data-yaw]");if(b)turnHead(Number(b.dataset.yaw))});
$("soundMode").addEventListener("change",stopAudio);
$("hrtfModel").addEventListener("change",()=>{stopAudio();$("audioStatus").textContent="同じ方向の練習音で聞き比べてください。"});
$("volume").addEventListener("input",e=>syncVolume(e.target.value));$("gameVolume").addEventListener("input",e=>syncVolume(e.target.value));
$("practice").addEventListener("click",e=>{const b=e.target.closest("button[data-dir]");if(b)playAt(practice[b.dataset.dir])});
$("start").addEventListener("click",start);$("replay").addEventListener("click",()=>{if(playing)stopAudio();else if(target)playAt(target,true)});
$("topMap").addEventListener("click",e=>{const p=mapPoint($("topMap"),e);selectTop((p.x-160)/27,(p.y-160)/27)});
$("sideMap").addEventListener("click",e=>{const p=mapPoint($("sideMap"),e);selectY((160-p.y)/45)});
$("directionKeys").addEventListener("click",e=>{const b=e.target.closest("button[data-angle]");if(b){const p=polar(Number(b.dataset.angle),RING);selectTop(p.x,p.z)}});
$("heightKeys").addEventListener("click",e=>{const b=e.target.closest("button[data-height]");if(b)selectY(Number(b.dataset.height))});
$("submit").addEventListener("click",submit);$("next").addEventListener("click",()=>{if(round===ROUNDS)finish();else{nextRound();playAt(target,true);$("game").scrollIntoView({block:"start"})}});$("quit").addEventListener("click",reset);$("restart").addEventListener("click",reset);
window.addEventListener("pagehide",stopAudio);document.addEventListener("visibilitychange",()=>{if(document.hidden)stopAudio()});
