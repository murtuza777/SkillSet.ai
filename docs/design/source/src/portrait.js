import {THREE,stage,sun} from './kit.js'; import {person,agent} from './cast.js';
(async()=>{ const q=new URLSearchParams(location.search); const id=q.get('id'),full=q.get('full'); const S=stage({w:512,h:512,dpr:devicePixelRatio,bg:null}); S.r.setClearColor(0,0);
 S.s.add(new THREE.HemisphereLight('#fff','#9fb0b8',1.5)); sun(S.s,{pos:[4,7,8],power:2.6,area:6,map:2048}); const rim=new THREE.DirectionalLight('#bfe8ff',1.6); rim.position.set(-6,4,-5); S.s.add(rim);
 const bot=['ledger','scout','quill'].includes(id); const o=bot?agent(id,q.get('mood')||'sure'):await person(id,q.get('clip')||'Idle',+(q.get('t')||.3)); o.rotation.y=(+q.get('r')||(-.45)); S.s.add(o);
 const cam=new THREE.PerspectiveCamera(26,1,.1,50); if(full){cam.position.set(0,1.7,7.4);cam.lookAt(0,1.28,0);} else {const y=bot?1.72:1.75; cam.position.set(0,y+.25,bot?4.9:4.6);cam.lookAt(0,y+(bot?.05:-.1),0);} S.r.render(S.s,cam); document.title='done'; })().catch(e=>{document.title='fail';console.log(e.stack)});
