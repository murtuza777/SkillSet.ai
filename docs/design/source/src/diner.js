import {THREE,make,sun} from './kit.js'; import {person,agent} from './cast.js';
export async function diner(s,{evening=true,night=false,moods=['sure','busy','busy'],happy=false}={}){ const g=new THREE.Group(); s.add(g); const jobs=[];
 const put=(n,x,z,r=0,sc=1,y=0)=>jobs.push(make(n).then(o=>{o.position.set(x,y,z);o.rotation.y=r*Math.PI/180;o.scale.setScalar(sc);g.add(o);return o;}));
 const R='restaurant/',C='city/',F='furniture/';
 // dining floor: planks
 const c=document.createElement('canvas');c.width=1024;c.height=1024;const x=c.getContext('2d');const tones=['#c98a5a','#c07f50','#d09463','#bd7b4d'];for(let r=0;r<8;r++){let px=-(r*170%400);while(px<1024){const l=300+((r*97+px)%160);x.fillStyle=tones[Math.abs(Math.floor(r*3+px/90))%4];x.fillRect(px,r*128,l-5,123);px+=l;}}x.globalCompositeOperation='destination-over';x.fillStyle='#8f5636';x.fillRect(0,0,1024,1024);
 const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=1000;t.repeat.set(2,1);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;
 const fl=new THREE.Mesh(new THREE.BoxGeometry(16,.5,8),[0,0,new THREE.MeshStandardMaterial({map:t,roughness:.7}),0,0,0].map(m=>m||new THREE.MeshStandardMaterial({color:'#7a4a30'})));fl.position.set(0,-.25,2);fl.receiveShadow=true;g.add(fl);
 for(let i=0;i<4;i++) put(R+'floor_kitchen',-6+i*4,-4,0,1,0);
 // back wall, kitchen side
 put(R+'wall_window_closed',-6,-6);put(R+'wall',-2,-6);put(R+'wall_window_closed',2,-6);put(R+'wall',6,-6);
 put(R+'fridge_A_decorated',-6.9,-4.75);put(R+'kitchencounter_straight_A_decorated',-4.8,-4.75);put(R+'kitchencounter_sink_backsplash',-2.8,-4.75);put(R+'oven',-.7,-4.75);put(R+'extractorhood',-.7,-5.2,0,1,2.1);put(R+'stove_multi_decorated' ,1.4,-4.75);put(R+'kitchencounter_straight_decorated',3.5,-4.75);put(R+'kitchencounter_straight_B_backsplash',5.5,-4.75);
 // left wall
 put(R+'wall',-8,-4,90);put(R+'wall_doorway',-8,0,90);put(R+'wall_window_open',-8,4,90);
 // pass counter
 for(const [i,n] of ['kitchencounter_straight_A','kitchencounter_straight_B','kitchencounter_straight_A','kitchencounter_straight_B'].entries()) put(R+n,-.6+i*2,-1.4,0);
 put(R+'food_burger',-1,-1.3,20,1,1);put(R+'food_burger',.4,-1.4,60,1,1);put(R+'food_dinner',1.8,-1.3,0,1,1);put(R+'food_burger',4.6,-1.4,0,1,1);
 for(const a of[0,1.6,3.2,4.8]) put(R+'chair_stool',a+.2,.35,0,1);
 // tables
 put(R+'table_round_A_decorated',5.3,3.6,15);put(R+'chair_A',7.2,3.6,-90);put(R+'chair_A',5.3,5.4,180);put(R+'chair_A',3.4,3.6,90);
 put(R+'table_round_A',-1.2,4.1,0);put(R+'chair_A',-1.2,2.2,0);
 // the clue: a wall of delivery bags by the door
 for(const [n,x,z,r,sc,y] of [['Box_A',-6.9,2.1,8,1.9,0],['Box_B',-6.8,3.5,-6,1.9,0],['Box_C',-6.9,2.2,-14,1.6,1.0],['Box_A',-6.8,3.5,12,1.6,1.0],['Box_B',-6.85,2.9,30,1.4,1.85],['Box_A',-5.7,2.2,28,1.5,0]]) put('prototype/'+n,x,z,r,sc,y);
 // outside
 const slab=(w,d,x,z,col,y=-.5)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,.5,d),new THREE.MeshStandardMaterial({color:col,roughness:.95}));m.position.set(x,y-.02,z);m.receiveShadow=true;g.add(m);};
 {const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.fillStyle='#8fb0b8';x.fillRect(0,0,256,256);x.fillStyle='#9bbcc3';x.fillRect(3,3,122,122);x.fillRect(131,131,122,122);x.fillStyle='#95b6be';x.fillRect(131,3,122,122);x.fillRect(3,131,122,122);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=1000;t.repeat.set(26,26);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;const m=new THREE.Mesh(new THREE.PlaneGeometry(110,110),new THREE.MeshStandardMaterial({map:t,roughness:.95}));m.rotation.x=-Math.PI/2;m.position.y=-.4;m.receiveShadow=true;g.add(m);}
 for(const [x,z,k] of [[-9.8,-6.4,'A'],[12,3,'B'],[11.6,-4,'A'],[-10,8.8,'B'],[10.4,9.2,'A'],[3.5,8.6,'B']]) put('medieval/tree_single_'+k,x,z,x*40,3.1,-.4); for(let i=-6;i<8;i++){put(C+'road_straight',-14.4,i*6.4,0,3.2,-.62);} for(let i=-6;i<9;i++) if(i!==-2) put(C+'road_straight',i*6.4-1.6,12.6,90,3.2,-.62);
 put(C+'car_hatchback',-12.9,3.4,0,3.1,-.3);put(C+'car_taxi',-12.9,-2.6,0,3.1,-.3);put(C+'car_sedan',-15.9,8,180,3.1,-.3);put(C+'car_stationwagon',4,13.9,90,3.1,-.3);
 for(const [n,xx,z,r] of [['building_A_withoutBase',-22,-8,90],['building_G_withoutBase',-22,0,90],['building_D_withoutBase',-22,8,90],['building_C_withoutBase',-7,-15,0],['building_E_withoutBase',1,-15,0],['building_H_withoutBase',9,-15,0],['building_B_withoutBase',17,-14,0]]) put(C+n,xx,z,r,3.4,-.4);
 put(C+'streetlight',-10.1,6.6,180,4,-.4);put(C+'bush',-9.6,-2.8,0,4,-.4);put(C+'bush',9.4,6.6,0,4,-.4);put(C+'bench',-9.6,3.6,90,3.6,-.4);put(C+'firehydrant',9.6,-.6,0,4,-.4);
 const who=async(id,x,z,r,clip,t,y=0)=>{const o=await person(id,clip,t);o.position.set(x,y,z);o.rotation.y=r*Math.PI/180;g.add(o);return o;};
 jobs.push(who('rosa',2.4,-2.9,10,happy?'Cheer':'Idle',.35),who('you',1.3,3.0,-62,'Idle',.5),who('guest1',6.85,3.6,-90,'Sit_Chair_Idle',.3),who('guest2',5.3,5.1,180,'Sit_Chair_Idle',.6),who('guest4',3.75,3.6,90,'Sit_Chair_Idle',.1),who('guest3',-6.3,-.6,50,'Interact',.5),who('guest2',4.95,.45,180,'Sit_Chair_Idle',.2));
 const bot=(k,m,x,z,r,sc=.82)=>{const o=agent(k,m);o.position.set(x,0,z);o.rotation.y=r*Math.PI/180;o.scale.setScalar(sc);g.add(o);return o;};
 bot('ledger',moods[0],-1.7,.9,40,1);bot('scout',moods[1],-4.3,2.3,-80);bot('quill',moods[2],-3.5,4.9,62);
 // papers on Quill's table
 for(const [a,b,r] of [[-1.7,4.0,.3],[-.9,4.5,-.4],[-1.1,3.6,.1]]){const p=new THREE.Mesh(new THREE.BoxGeometry(.5,.02,.68),new THREE.MeshStandardMaterial({color:'#fff'}));p.position.set(a,1.02,b);p.rotation.y=r;p.castShadow=true;g.add(p);}
 await Promise.all(jobs);
 if(night){ s.add(new THREE.HemisphereLight('#5f86c9','#101c38',.75)); sun(s,{pos:[10,20,14],color:'#8fb2ff',power:.75,area:26}); for(const [a,y,b,i,d] of [[.4,1.9,3.6,34,9],[-1.2,1.7,4.1,26,7]]){const p=new THREE.PointLight('#ffbe6b',i,d,1.6);p.position.set(a,y,b);p.castShadow=true;p.shadow.mapSize.set(1024,1024);p.shadow.bias=-.004;s.add(p);} const f=new THREE.Mesh(new THREE.ConeGeometry(.09,.28,12),new THREE.MeshBasicMaterial({color:'#ffe9a8'}));f.position.set(-1.2,1.62,4.1);s.add(f);const cd=new THREE.Mesh(new THREE.CylinderGeometry(.13,.15,.5,16),new THREE.MeshStandardMaterial({color:'#fff'}));cd.position.set(-1.2,1.25,4.1);s.add(cd); return g; }
 s.add(new THREE.HemisphereLight(evening?'#ffe9cf':'#ffffff',evening?'#5c7f8c':'#9ab',evening?1.05:1.5)); sun(s,{pos:[16,20,6],color:evening?'#ffdcb0':'#fff4e0',power:evening?3.1:2.8,area:26});
 for(const [a,b] of [[-4,-3],[2,-3.4],[5.3,3.6],[-2,3]]){const p=new THREE.PointLight('#ffcf8a',14,11,1.7);p.position.set(a,4.2,b);s.add(p);}
 return g; }
