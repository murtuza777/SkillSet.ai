import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
export { THREE };
const loader=new GLTFLoader(), cache={}; let index;
export async function load(name){ index??=await (await fetch('/models.json')).json();
  if(!index[name]) throw new Error('no model '+name);
  return cache[name]??=loader.loadAsync(index[name]); }
export async function make(name){ const g=await load(name); const o=SkeletonUtils.clone(g.scene);
  o.traverse(m=>{ if(m.isMesh){ m.castShadow=m.receiveShadow=true; m.frustumCulled=false; } }); o.userData.clips=g.animations; return o; }
export function pose(o,clip,t=0.5){ const c=o.userData.clips.find(a=>a.name===clip); if(!c) throw new Error('no clip '+clip+': '+o.userData.clips.map(a=>a.name));
  const m=new THREE.AnimationMixer(o); m.clipAction(c).play(); m.update(t*c.duration); }
export function stage({w,h,dpr=1,bg}){ const r=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,alpha:bg===null}); r.setPixelRatio(dpr); r.setSize(w,h);
  r.shadowMap.enabled=true; r.shadowMap.type=THREE.PCFSoftShadowMap; r.toneMapping=THREE.ACESFilmicToneMapping; document.getElementById('stage').append(r.domElement);
  const s=new THREE.Scene(); if(bg) s.background=new THREE.Color(bg); return {r,s,w,h,dpr}; }
export function iso(size,w,h,dir=[1,.9,1],target=[0,0,0]){ const a=w/h; const c=new THREE.OrthographicCamera(-size*a,size*a,size,-size,.1,400);
  c.position.set(target[0]+dir[0]*60,target[1]+dir[1]*60,target[2]+dir[2]*60); c.lookAt(...target); c.updateMatrixWorld(); return c; }
export function sun(s,{pos=[12,20,8],color='#fff1d6',power=3,area=22,map=4096}={}){ const l=new THREE.DirectionalLight(color,power); l.position.set(...pos); l.castShadow=true;
  Object.assign(l.shadow.camera,{left:-area,right:area,top:area,bottom:-area,near:.1,far:120}); l.shadow.mapSize.set(map,map); l.shadow.bias=-.0004; l.shadow.normalBias=.03; l.shadow.radius=5; s.add(l,l.target); return l; }
export function finish({r,s,w,h,dpr},cam,{ao=1,radius=.6,bloom=0,threshold=1}={}){ const t=new THREE.WebGLRenderTarget(w*dpr,h*dpr,{type:THREE.HalfFloatType,samples:4}); const c=new EffectComposer(r,t); c.setPixelRatio(dpr); c.setSize(w,h);
  c.addPass(new RenderPass(s,cam)); if(ao){ const g=new GTAOPass(s,cam,w*dpr,h*dpr); g.updateGtaoMaterial({radius,distanceExponent:1,thickness:1,scale:1.2,samples:16}); g.blendIntensity=ao; c.addPass(g);} if(bloom) c.addPass(new UnrealBloomPass(new THREE.Vector2(w,h),bloom,.5,threshold)); c.addPass(new OutputPass()); c.render(); }
export function toScreen(v,cam,w,h){ const p=new THREE.Vector3(...v).project(cam); return [ (p.x+1)/2*w, (1-p.y)/2*h ]; }
