import {THREE,stage,iso,sun,finish} from './kit.js'; import {person,agent} from './cast.js';
(async()=>{ const S=stage({w:1600,h:800,bg:'#dfe6e8'}); S.s.add(new THREE.HemisphereLight('#fff','#99a',1.3)); sun(S.s,{area:20,power:2.6}); let i=0;
 const fl=new THREE.Mesh(new THREE.PlaneGeometry(80,80),new THREE.MeshStandardMaterial({color:'#dfe6e8'})); fl.rotation.x=-Math.PI/2; fl.receiveShadow=true; S.s.add(fl);
 for(const n of ['rosa','you','guest1','guest2','guest3','guest4']){ const o=await person(n,['Idle','Interact','Sit_Chair_Idle','Idle','Walking_A','Idle'][i],.4); o.position.x=(i-4)*2.5; S.s.add(o); i++; }
 for(const [k,m] of [['ledger','sure'],['scout','busy'],['quill','busy']]){ const o=agent(k,m); o.position.x=(i-4)*2.5; o.rotation.y=-.35; S.s.add(o); i++; }
 finish(S,iso(5,1600,800,[.15,.4,1],[0,1.2,0]),{ao:.8}); document.title='done'; })().catch(e=>{document.title='fail';console.log(e.stack)});
