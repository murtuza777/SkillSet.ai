import {THREE,load,make,pose} from './kit.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
const shade=(hex,f)=>{const c=new THREE.Color(hex); const h={}; c.getHSL(h); c.setHSL(h.h,h.s,THREE.MathUtils.clamp(h.l*f,0,1)); return '#'+c.getHexString();};
async function recolor(base,cells){ const g=await load('character/'+base); let img; g.scene.traverse(m=>{ if(m.isMesh&&m.material.map) img??=m.material.map.image; });
  const c=document.createElement('canvas'); c.width=c.height=1024; const x=c.getContext('2d'); x.drawImage(img,0,0,1024,1024);
  for(const [k,v] of Object.entries(cells)){ const [a,b]=k.split(',').map(Number); const y=x.createLinearGradient(0,b*256,0,b*256+256); y.addColorStop(0,shade(v,1.12)); y.addColorStop(1,shade(v,.72)); x.fillStyle=y; x.fillRect(a*128,b*256,128,256); }
  const t=new THREE.CanvasTexture(c); t.flipY=false; t.colorSpace=THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({map:t,roughness:.85}); }
async function part(base,keep,cells,clip,t){ const o=await make('character/'+base); const mat=await recolor(base,cells); const r=(await load('character/Rogue')).animations; 
  o.traverse(m=>{ if(!m.isMesh) return; const ok=keep.some(k=>m.name===base+'_'+k); m.visible=ok; if(ok){m.material=mat;} }); o.userData.clips=o.userData.clips.length?o.userData.clips:r; pose(o,clip,t); return o; }
const BODY=['ArmLeft','ArmRight','Body','LegLeft','LegRight'];
export const people={
  rosa:{head:'Rogue',skin:'#b9764a',hair:'#2a1a17',body:'Mage',cloth:{'0,1':'#f4f6f5','1,1':'#f4f6f5','7,1':'#dfe5e4','0,2':'#e4503a','3,0':'#e4503a','4,0':'#e4503a','5,0':'#e4503a','2,2':'#e4503a','3,2':'#7a3a2c','5,1':'#33424a','6,1':'#33424a','6,0':'#33424a'}},
  you:{head:'Mage',skin:'#8d5a3b',hair:'#1c1614',body:'Knight',cloth:null,main:'#ffc83d'},
  omar:{head:'Knight',skin:'#a9714c',hair:'#1f1a1a',body:'Mage',cloth:{'0,1':'#3f6fd8','1,1':'#3f6fd8','7,1':'#2d52a3','0,2':'#2d52a3','2,2':'#ffc83d','3,2':'#22314a','5,1':'#22314a','6,1':'#22314a','6,0':'#22314a'}},
  june:{head:'Mage',skin:'#f1c6a6',hair:'#b5482a',body:'Rogue',cloth:{'0,1':'#2fa58a','1,1':'#1f7a66','1,2':'#fff0c9'}},
  theo:{head:'Barbarian',skin:'#e2ac86',hair:'#5a4032',body:'Mage',cloth:{'0,1':'#e9eef0','1,1':'#e9eef0','7,1':'#c9d5d9','0,2':'#1e4553','3,0':'#1e4553','4,0':'#1e4553','5,0':'#1e4553','2,2':'#1e4553','3,2':'#14323d','5,1':'#33424a','6,1':'#33424a','6,0':'#33424a'}},
  mina:{head:'Rogue',skin:'#f0c9a2',hair:'#191a20',body:'Mage',cloth:{'0,1':'#f7fafa','1,1':'#f7fafa','7,1':'#dbe9e6','0,2':'#2fa58a','2,2':'#2fa58a','3,2':'#1f7a66','3,0':'#dbe9e6','4,0':'#dbe9e6','5,0':'#dbe9e6','5,1':'#24555f','6,1':'#24555f','6,0':'#24555f'}},
  walt:{head:'Barbarian',skin:'#edc3a2',hair:'#ecebe5',body:'Rogue',cloth:{'0,1':'#7a5b3c','1,1':'#5e442b','1,2':'#d9b04a'}},
  ines:{head:'Mage',skin:'#c98c5e',hair:'#3a2218',body:'Mage',cloth:{'0,1':'#8a5bc7','1,1':'#8a5bc7','7,1':'#6a419f','0,2':'#6a419f','2,2':'#ffd9e0','3,2':'#432a66','5,1':'#432a66','6,1':'#432a66','6,0':'#432a66'}},
  kofi:{head:'Knight',skin:'#5f3d2a',hair:'#15110f',body:'Rogue',cloth:{'0,1':'#ff9f43','1,1':'#e07f1e','1,2':'#14323d'}},
  guest1:{head:'Knight',skin:'#f0c09a',hair:'#7c4a2a',body:'Mage',cloth:{'0,1':'#3f7f8c','1,1':'#3f7f8c','7,1':'#2f5f6a','0,2':'#2f5f6a'}},
  guest2:{head:'Rogue',skin:'#e8b48f',hair:'#d8a24a',body:'Rogue',cloth:{'0,1':'#c4553c','1,1':'#8d3426','1,2':'#f2d9a0'}},
  guest3:{head:'Barbarian',skin:'#a9714c',hair:'#e8e6e0',body:'Mage',cloth:{'0,1':'#6a7f3a','1,1':'#6a7f3a','7,1':'#55662f','0,2':'#55662f'}},
  guest4:{head:'Mage',skin:'#f1c6a6',hair:'#4a2d22',body:'Rogue',cloth:{'0,1':'#d9dfe0','1,1':'#f0f3f3','1,2':'#30444c'}},
};
export async function person(id,clip='Idle',t=.3){ const p=typeof id==='string'?people[id]:id; const g=new THREE.Group(); const cloth={...(p.cloth||{})};
  if(p.body==='Knight'){ const m=p.main; Object.assign(cloth,{'2,0':'#26323a','3,0':m,'4,0':shade(m,.9),'7,0':m,'5,0':'#2b4a55','6,0':'#2b4a55','0,1':'#e4503a','1,1':'#fff','2,1':m,'3,1':m,'4,1':'#fff','5,1':'#2b4a55','6,1':'#26323a','7,1':'#2b4a55','0,2':m,'1,2':'#2b4a55','2,2':'#e4503a','3,2':'#2b4a55','4,2':m,'5,2':m}); }
  g.add(await part(p.body,BODY,{'0,0':p.skin,'7,2':p.skin,...cloth},clip,t));
  g.add(await part(p.head,['Head'],{'0,0':p.skin,'1,0':p.hair,...(p.headCells||{})},clip,t)); return g; }

// --- agents ---
const M=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.45,metalness:.05,...o});
const mesh=(g,m,p=[0,0,0],r=[0,0,0])=>{const o=new THREE.Mesh(g,m);o.position.set(...p);o.rotation.set(...r);o.castShadow=o.receiveShadow=true;return o;};
const box=(w,h,d,r=.12)=>new RoundedBoxGeometry(w,h,d,5,r);
function face(kind,color,w=256,h=160){ const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.fillStyle='#0d2229';x.fillRect(0,0,w,h);x.fillStyle=x.strokeStyle=color;x.lineWidth=16;x.lineCap='round';
  const eye=(px,py,rw,rh)=>{x.beginPath();x.roundRect(px-rw/2,py-rh/2,rw,rh,Math.min(rw,rh)/2);x.fill();};
  if(kind==='sure'){eye(80,66,28,50);eye(176,66,28,50);x.beginPath();x.arc(128,92,26,.25*Math.PI,.75*Math.PI);x.stroke();}
  if(kind==='busy'){eye(80,76,44,16);eye(176,76,44,16);x.beginPath();x.moveTo(106,118);x.lineTo(150,118);x.stroke();}
  if(kind==='doubt'){eye(80,70,26,40);eye(176,62,26,54);x.beginPath();x.moveTo(104,122);x.quadraticCurveTo(116,108,128,122);x.quadraticCurveTo(140,134,152,120);x.stroke();}
  if(kind==='off'){x.globalAlpha=.55;x.lineWidth=9;for(const e of[80,176]){x.beginPath();x.moveTo(e-20,72);x.quadraticCurveTo(e,88,e+20,72);x.stroke();}}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return new THREE.MeshStandardMaterial({map:t,emissive:'#fff',emissiveMap:t,emissiveIntensity:kind==='off'?.35:1.3,roughness:.25}); }
export function agent(kind,mood='sure'){ const g=new THREE.Group(); const dark=M('#1d3a44'), pale=M('#eef4f4'), steel=M('#9db2b8',{metalness:.35,roughness:.35});
  if(kind==='ledger'){ const c=M('#e4503a'); // counts things: a till with a paper roll
    g.add(mesh(box(1.15,.5,.9,.16),dark,[0,.27,0])); for(const s of[-.42,.42]) g.add(mesh(new THREE.CylinderGeometry(.24,.24,.22,24),steel,[s,.22,.28],[0,0,Math.PI/2]),mesh(new THREE.CylinderGeometry(.24,.24,.22,24),steel,[s,.22,-.28],[0,0,Math.PI/2]));
    g.add(mesh(box(1.25,.62,1,.16),c,[0,.82,0])); for(let i=0;i<3;i++)for(let j=0;j<2;j++) g.add(mesh(box(.2,.12,.1,.03),i===2&&j===0?M('#ffc83d'):pale,[-.3+i*.3,.92-j*.19,.5]));
    g.add(mesh(box(1.4,.88,.78,.2),c,[0,1.66,-.02])); g.add(mesh(new THREE.PlaneGeometry(1.1,.66),face(mood,'#ffe08a'),[0,1.66,.375])); g.add(mesh(box(1.18,.74,.06,.08),dark,[0,1.66,.34]));
    g.add(mesh(new THREE.CylinderGeometry(.17,.17,.7,24),pale,[0,2.2,-.1],[0,0,Math.PI/2])); const pg=new THREE.PlaneGeometry(.6,.7,1,8); const pp=pg.attributes.position; for(let i=0;i<pp.count;i++){const y=pp.getY(i); pp.setZ(i,.18*Math.pow((y+.35)/.7,2));} pg.computeVertexNormals(); g.add(mesh(pg,M('#fff',{side:2}),[0,2.45,-.28]));
    for(const s of[-1,1]){ g.add(mesh(new THREE.CapsuleGeometry(.09,.38,6,12),steel,[s*.74,.86,.12],[-.5,0,s*.2])); g.add(mesh(new THREE.SphereGeometry(.15,18,14),dark,[s*.79,.62,.28])); } }
  if(kind==='scout'){ const c=M('#2fa58a'); // finds things out: one big lens, dish on top
    g.add(mesh(new THREE.SphereGeometry(.46,28,20),dark,[0,.46,0])); g.add(mesh(new THREE.TorusGeometry(.46,.06,12,36),steel,[0,.46,0],[Math.PI/2,0,0]));
    g.add(mesh(new THREE.CylinderGeometry(.3,.44,.5,28),c,[0,1.02,0])); g.add(mesh(new THREE.CylinderGeometry(.12,.12,.22,16),steel,[0,1.32,0]));
    g.add(mesh(new THREE.SphereGeometry(.56,32,24),c,[0,1.8,0])); g.add(mesh(new THREE.CylinderGeometry(.42,.46,.3,36),pale,[0,1.8,.42],[Math.PI/2,0,0])); g.add(mesh(new THREE.CylinderGeometry(.35,.35,.06,36),dark,[0,1.8,.58],[Math.PI/2,0,0]));
    g.add(mesh(new THREE.SphereGeometry(.2,24,18),M(mood==='off'?'#2a4a52':'#8ff0d4',{emissive:'#4fe0bd',emissiveIntensity:mood==='off'?0:1}),[0,1.8,.56])); g.add(mesh(new THREE.SphereGeometry(.06,12,10),M('#fff',{emissive:'#fff',emissiveIntensity:1.5}),[.09,1.9,.75]));
    g.add(mesh(new THREE.CylinderGeometry(.04,.04,.4,10),steel,[.22,2.4,-.05],[0,0,-.25])); g.add(mesh(new THREE.SphereGeometry(.3,24,12,0,Math.PI*2,0,Math.PI*.42),M('#ffc83d',{side:2}),[.33,2.86,-.02],[2.6,0,.5]));
    for(const s of[-1,1]){ g.add(mesh(new THREE.CapsuleGeometry(.08,.34,6,12),steel,[s*.5,1.0,.08],[-.4,0,s*.45])); g.add(mesh(new THREE.SphereGeometry(.13,18,14),dark,[s*.6,.78,.22])); } }
  if(kind==='quill'){ const c=M('#3f6fd8'); // writes things up: tall, pen nib crest
    g.add(mesh(new THREE.CylinderGeometry(.36,.5,.22,28),dark,[0,.13,0])); g.add(mesh(new THREE.CapsuleGeometry(.4,.62,10,28),c,[0,.95,0])); g.add(mesh(box(.42,.52,.08,.05),pale,[0,.98,.39])); for(let i=0;i<3;i++) g.add(mesh(box(i===2?.18:.3,.04,.03,.01),dark,[i===2?-.06:0,1.12-i*.13,.45]));
    g.add(mesh(new THREE.CapsuleGeometry(.42,.22,12,30),c,[0,1.86,0],[0,0,Math.PI/2])); g.add(mesh(box(.86,.52,.12,.18),dark,[0,1.86,.36])); g.add(mesh(new THREE.PlaneGeometry(.76,.44),face(mood,'#bcd2ff'),[0,1.86,.425]));
    const nib=new THREE.Shape(); nib.moveTo(0,0.62); nib.quadraticCurveTo(.2,.3,.17,0); nib.lineTo(-.17,0); nib.quadraticCurveTo(-.2,.3,0,.62); const e=new THREE.ExtrudeGeometry(nib,{depth:.1,bevelSize:.02,bevelThickness:.02,bevelSegments:3}); g.add(mesh(e,M('#ffc83d',{metalness:.5,roughness:.3}),[0,2.26,-.05])); g.add(mesh(box(.03,.3,.14,.01),dark,[0,2.5,0]),mesh(new THREE.SphereGeometry(.05,12,10),dark,[0,2.36,.06]));
    for(const s of[-1,1]){ g.add(mesh(new THREE.CapsuleGeometry(.08,.42,6,12),steel,[s*.52,.98,.1],[-.6,0,s*.25])); g.add(mesh(new THREE.SphereGeometry(.13,18,14),dark,[s*.56,.72,.28])); } }
  return g; }
