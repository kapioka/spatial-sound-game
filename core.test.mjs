import test from 'node:test';import assert from 'node:assert/strict';import{azimuth,polar,angleError,topPick,heightPick,score,randomTarget,MAX_R,MAX_Y,RING}from './core.mjs';
test('前右後左と座標系',()=>{for(const a of[0,90,180,270])assert.ok(Math.abs(azimuth(polar(a,3))-a)<1e-8)});
test('角度差は境界をまたいでも正しい',()=>assert.equal(angleError(359,1),2));
test('基本方角は45度刻み・固定距離',()=>{const p=topPick(.2,-2,'easy');assert.equal(azimuth(p),0);assert.equal(Math.hypot(p.x,p.z),RING);assert.equal(topPick(0,0,'easy'),null)});
test('上級位置の半径は制限内',()=>{assert.ok(Math.hypot(...[topPick(10,10,'hard').x,topPick(10,10,'hard').z])<=MAX_R+1e-8)});
test('高さの範囲・基本3段階',()=>{assert.equal(heightPick(10,'hard'),MAX_Y);assert.equal(heightPick(-1.3,'easy'),-1.65);assert.equal(heightPick(.3,'easy'),0)});
test('全同一点で100点',()=>{for(const m of['easy','hard']){const p=polar(45,RING,1.65);assert.equal(score(p,p,m).points,100)}});
test('反対方向かつ逆高さでは低点',()=>{const p=polar(0,RING,1.65),q=polar(180,RING,-1.65);assert.equal(score(p,q,'easy').points,0)});
test('標的の水平範囲と高さ',()=>{for(let i=0;i<200;i++)for(const m of['easy','hard']){const p=randomTarget(m);assert.ok(Math.hypot(p.x,p.z)<=MAX_R);assert.ok(Math.abs(p.y)<=MAX_Y);assert.ok(score(p,p,m).points===100)}});
