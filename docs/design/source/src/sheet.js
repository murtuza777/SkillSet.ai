import {THREE,make,load,stage,iso,sun,finish,toScreen,pose} from './kit.js';
(async()=>{ const q=new URLSearchParams(location.search); const names=q.get('m').split(','); const w=1600,h=+q.get('h')||1000,cols=+q.get('c')||10,gap=+q.get('g')||4;
 const S=stage({w,h,bg:'#cfd8dc'}); S.s.add(new THREE.HemisphereLight('#fff','#889',1.4)); sun(S.s,{area:60});
 const cam=iso(+q.get('z')||18,w,h,[.0,.75,1]); const rows=Math.ceil(names.length/cols);
 for(let i=0;i<names.length;i++){ const o=await make(names[i]); if(q.get('p')) try{pose(o,q.get('p'))}catch(e){console.log(e.message)} const x=(i%cols-(cols-1)/2)*gap,z=(Math.floor(i/cols)-(rows-1)/2)*gap*1.35; o.position.set(x,0,z); S.s.add(o);
  const b=new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()); const [sx,sy]=toScreen([x,-.3,z+gap*.45],cam,w,h); const d=document.createElement('div'); d.textContent=names[i].split('/')[1]+' '+[b.x,b.y,b.z].map(v=>v.toFixed(1)).join('×'); d.style.cssText=`position:absolute;left:${sx}px;top:${sy}px;transform:translateX(-50%);font:10px sans-serif;white-space:nowrap`; document.body.append(d);}
 finish(S,cam,{ao:0}); document.title='done'; })().catch(e=>{document.title='fail';console.log(e.stack)});
