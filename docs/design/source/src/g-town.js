import {THREE,make,stage,iso,sun,finish,toScreen} from './kit.js';
(async()=>{ const w=innerWidth,h=innerHeight,dpr=devicePixelRatio; const S=stage({w,h,dpr,bg:'#8ed0d6'}); const s=S.s, jobs=[]; const N=14, off=-(N-1);
 const put=(n,x,z,r=0,sc=1,y=0)=>{jobs.push(make(n).then(o=>{o.position.set(x,y,z);o.rotation.y=r*Math.PI/180;o.scale.setScalar(sc);s.add(o);}));};
 const X=i=>off+i*2; // tile centre
 const road=i=>i===3||i===8||i===12; const H=i=>i===4||i===9; const C='city/';
 const T={}; const B='ABCDEFGH';
 // named places on tiles [i,j]
 const place={ '7,8':['building_A',0],'2,8':['building_C',90],'11,8':['building_H',90],'7,3':['building_G',90],'2,3':['building_D',90] };
 const park=new Set(['5,6','6,6','5,7','6,7','5,8','6,8']), field=new Set(['9,10','10,10','11,10','9,11','10,11','11,11','9,12','10,12','11,12','9,13','10,13','11,13']);
 let sd=7; const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;
 const slab=(x,z,c,y=.0,sz=2)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(sz,.1,sz),new THREE.MeshStandardMaterial({color:c,roughness:.95}));m.position.set(x,y,z);m.receiveShadow=true;s.add(m);};
 for(let i=0;i<N;i++)for(let j=0;j<N;j++){ const x=X(i),z=X(j),k=i+','+j; const r=road(i),q=H(j);
  if(r&&q) put(C+'road_junction',x,z); else if(r) put(C+(rnd()<.12?'road_straight_crossing':'road_straight'),x,z); else if(q) put(C+(rnd()<.12?'road_straight_crossing':'road_straight'),x,z,90);
  else if(park.has(k)){ slab(x,z,'#7cc36a',.05); const c=rnd()<.5?'A':'B'; put('medieval/tree_single_'+c,x+(rnd()-.5),z+(rnd()-.5),rnd()*360,.62,.08); if(rnd()<.8)put('medieval/tree_single_'+(c==='A'?'B':'A'),x+(rnd()-.5)*1.5,z+(rnd()-.5)*1.5,rnd()*360,.5,.08);} 
  else if(field.has(k)){ slab(x,z,(i+j)%2?'#d9b04a':'#8cc152',.05); for(let a=-3;a<4;a++){const m=new THREE.Mesh(new THREE.BoxGeometry(1.8,.16,.12),new THREE.MeshStandardMaterial({color:(i+j)%2?'#e8c45e':'#5fa23c'}));m.position.set(x,.16,z+a*.26);m.castShadow=m.receiveShadow=true;s.add(m);} }
  else { const p=place[k]; if(p) put(C+p[0],x,z,p[1]); else { const face=i<N-1&&road(i+1)?90:road(i-1)?-90:H(j+1)?0:180; if(rnd()<.18){put(C+'base',x,z);put(C+'bush',x-.4,z+.3);put(C+'bench',x+.3,z,rnd()*360);put('medieval/tree_single_A',x+.4,z-.5,0,.5,.05);} else put(C+'building_'+B[Math.floor(rnd()*8)],x,z,face); } } }
 // farmhouse + windmill feel
 put('medieval/building_windmill_red',X(12)+2.2,X(11),200,1.5,.05); put('medieval/building_home_A_yellow',X(10),X(9)+1.6,0,1.5,.05);
 // cars
 for(const [n,i,j,r,dx,dz] of [['car_taxi',3,2,0,.35,.3],['car_sedan',3,6,180,-.35,0],['car_hatchback',8,7,0,.35,.4],['car_stationwagon',8,1,180,-.35,0],['car_police',6,4,90,0,.35],['car_hatchback',10,9,90,.2,.35],['car_taxi',5,9,-90,0,-.35],['car_sedan',12,6,0,.35,0],['car_stationwagon',1,4,90,0,.35]]) put(C+n,X(i)+dx,X(j)+dz,r,1,.06);
 for(const j of[1,6,11]) for(const i of [3,8,12]) put(C+'streetlight',X(i)+.95,X(j),180,1,.05);
 await Promise.all(jobs);
 // water and shore
 const sea=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.MeshStandardMaterial({color:'#6fc3cf',roughness:.35})); sea.rotation.x=-Math.PI/2; sea.position.y=-1.1; sea.receiveShadow=true; s.add(sea);
 const land=new THREE.Mesh(new THREE.BoxGeometry(N*2+1.6,1,N*2+1.6),new THREE.MeshStandardMaterial({color:'#e9d7a4',roughness:1})); land.position.y=-.56; land.receiveShadow=true; s.add(land);
 s.add(new THREE.HemisphereLight('#ffffff','#7fb4b0',1.35)); sun(s,{pos:[14,22,4],color:'#ffedcc',power:3,area:24});
 const z=+(new URLSearchParams(location.search).get('z')||9.6); const cam=iso(z,w,h,[1,.98,1],[+(document.body.dataset.tx||-2.4),0,+(document.body.dataset.tz||-1.4)]);
 finish(S,cam,{ao:1,radius:.35,bloom:0}); console.log('POS',JSON.stringify(Object.fromEntries([['rosa',7,8,2],['theo',11,8,3.3],['mina',2,8,3.2],['post',7,3,3.2],['workshop',2,3,3.2],['farm',10,11,1.6]].map(([k,i,j,y])=>[k,toScreen([X(i),y,X(j)],cam,w,h).map((n,a)=>+(n/(a?h:w)*100).toFixed(2))])))); document.querySelectorAll('[data-tile]').forEach(e=>{const [i,j,y]=e.dataset.tile.split(',').map(Number);const [a,b]=toScreen([X(i),y,X(j)],cam,w,h);e.style.left=a+'px';e.style.top=b+'px';}); document.title='done'; })().catch(e=>{document.title='fail';console.log(e.stack)});
