import {THREE,stage,iso,finish,toScreen} from './kit.js'; import {diner} from './diner.js';
(async()=>{ const q=new URLSearchParams(location.search); const w=innerWidth,h=innerHeight,dpr=devicePixelRatio; const S=stage({w,h,dpr,bg:q.get('night')?'#0c1830':'#7f9695'}); await diner(S.s,{night:!!q.get('night'),evening:!q.get('day'),happy:!!q.get('day'),moods:(q.get('moods')||'sure,busy,busy').split(',')});
 const cam=iso(+(q.get('z')||8.5),w,h,[1,.92,1],(q.get('t')||'-1.9,0,-.1').split(',').map(Number)); 
 const ring=new THREE.Mesh(new THREE.RingGeometry(.72,.9,48),new THREE.MeshBasicMaterial({color:'#ffc83d',side:2})); ring.rotation.x=-Math.PI/2; ring.position.set(1,.03,2.3); S.s.add(ring);
 finish(S,cam,{ao:1,radius:.7,bloom:.12,threshold:.95});
 window.at=(...v)=>toScreen(v,cam,w,h); document.querySelectorAll('[data-at]').forEach(e=>{const [x,y]=window.at(...e.dataset.at.split(',').map(Number)); e.style.left=x+'px'; e.style.top=y+'px';}); document.title='done'; })().catch(e=>{document.title='fail';console.log(e.stack)});
