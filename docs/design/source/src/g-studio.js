import {THREE,make,stage,iso,sun,finish,toScreen} from './kit.js'; import {person,agent} from './cast.js';
(async()=>{ const q=new URLSearchParams(location.search),dark=q.has('dark'),only=q.get('only'),mood=q.get('mood')||'sure'; const w=innerWidth,h=innerHeight,dpr=devicePixelRatio; const S=stage({w,h,dpr,bg:only?null:dark?'#070d18':'#122238'}); const s=S.s; const jobs=[]; await document.fonts.load("16px 'Jersey 15'"); const F='furniture/',C='city/';
 const M=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.85,...o});
 const bx=(a,b,c,x,y,z,m,sh=true)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(a,b,c),typeof m==='string'?M(m):m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=sh;s.add(o);return o;};
 const put=(n,x,z,r=0,sc=1,y=0)=>jobs.push(make(n).then(o=>{o.position.set(x,y,z);o.rotation.y=r*Math.PI/180;o.scale.setScalar(sc);s.add(o);}));
 // pixel screens: small canvases, hard edges
 const px=(W,H,draw)=>{const c=document.createElement('canvas');c.width=W;c.height=H;draw(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.magFilter=t.minFilter=THREE.NearestFilter;t.generateMipmaps=false;return new THREE.MeshBasicMaterial({map:t,toneMapped:false});};
 const code=px(48,30,x=>{x.fillStyle='#0e1a2b';x.fillRect(0,0,48,30);[[4,3,14,'#7eaef5'],[7,6,22,'#d3efe0'],[7,9,17,'#5bb262'],[10,12,24,'#5bb262'],[10,15,12,'#5bb262'],[7,18,19,'#d3efe0'],[10,21,26,'#ffc83d'],[7,24,9,'#d3efe0'],[4,27,5,'#7eaef5']].forEach(([a,b,l,c])=>{x.fillStyle=c;x.fillRect(a,b,l,1.6)});});
 const tests=px(48,30,x=>{x.fillStyle='#0e1a2b';x.fillRect(0,0,48,30);for(const [y,c] of [[5,'#5bb262'],[14,'#5bb262']]){x.fillStyle=c;x.fillRect(4,y,6,6);x.fillStyle='#d3efe0';x.fillRect(14,y+2,26,2);}x.fillStyle='#2f5f78';x.fillRect(4,23,6,6);x.fillRect(14,25,18,2);});
 const logs=px(48,30,x=>{x.fillStyle='#0e1a2b';x.fillRect(0,0,48,30);for(let i=0;i<7;i++){const hot=i===3||i===4;x.fillStyle=hot?'#e4503a':'#2f5f78';if(hot)x.fillRect(2,2+i*4,44,3);x.fillStyle=hot?'#fff':'#86c5bd';x.fillRect(4,3+i*4,8,1);x.fillRect(15,3+i*4,hot?22:12+((i*7)%14),1);}});
 // the big wall screen: a quiet night logo, so any client fits
 const off=M('#0b1420');
 const wall=dark?off:px(116,56,x=>{x.fillStyle='#17293f';x.fillRect(0,0,116,56);x.fillStyle='#ffc83d';x.fillRect(0,0,116,12);x.fillStyle='#0e1a2b';x.font="15px 'Jersey 15'";x.fillText("Night studio",5,10);
  x.fillStyle='#86c5bd';x.fillText('You decide',6,28);x.fillText('AI helps',6,41);x.fillStyle='#ffc83d';for(let i=0;i<9;i++)x.fillRect(6+i*7,47,5,4);
  x.fillStyle='#ffe0a0';x.beginPath();x.arc(98,34,11,0,7);x.fill();x.fillStyle='#17293f';x.beginPath();x.arc(103,30,10,0,7);x.fill();});
 if(!only){
 // floor
 for(let i=-8;i<8;i++)for(let j=-6;j<6;j++) bx(1,.4,1,i+.5,-.2,j+.5,j<-1?((i+j)&1?'#2f6577':'#2a5868'):((j&1)?'#a9683f':'#b47248'));
 bx(16.3,.5,12.3,0,-.5,0,'#5d3a28');
 // walls
 bx(16.3,4.4,.3,0,2.0,-6.15,'#2f6b7c');bx(16.3,1,.34,0,.5,-6.12,'#8a4f36');bx(16.3,.12,.42,0,1.05,-6.1,'#d18652');bx(16.4,.18,.44,0,4.2,-6.15,'#1b3a50');
 bx(.3,4.4,12.3,-8.15,2.0,0,'#2a6171');bx(.34,1,12.3,-8.12,.5,0,'#7c4630');bx(.42,.12,12.3,-8.1,1.05,0,'#c57b49');bx(.44,.18,12.4,-8.15,4.2,0,'#1b3a50');
 // wall screen on the left wall
 bx(.16,2.75,5.6,-7.95,2.5,2.9,'#0e1a2b'); {const m=new THREE.Mesh(new THREE.PlaneGeometry(5.35,2.55),wall);m.position.set(-7.84,2.5,2.9);m.rotation.y=Math.PI/2;s.add(m);}
 // job board on the back wall
 bx(4.4,2.1,.14,4.7,2.75,-5.95,'#5e3a24');bx(4.15,1.85,.14,4.7,2.75,-5.9,'#d9a066');[[3.2,3.2,'#fff'],[4.2,3.25,'#ffc83d'],[5.2,3.15,'#fff'],[6.2,3.2,'#86c5bd'],[3.4,2.3,'#ef8f86'],[4.5,2.28,'#fff'],[5.6,2.3,'#fff']].forEach(([x,y,c])=>{bx(.66,.66,.04,x,y,-5.8,M(c),false);bx(.4,.06,.04,x,y+.1,-5.77,M('#21405a'),false);bx(.4,.06,.04,x,y-.08,-5.77,M('#6b7a8c'),false);});
 // window with a pixel night
 const city=px(72,44,x=>{x.fillStyle='#17293f';x.fillRect(0,0,72,44);x.fillStyle='#ffe0a0';x.fillRect(56,6,7,7);let sd=9;const R=()=>(sd=(sd*16807)%2147483647)/2147483647;for(let a=0;a<72;a+=9){const hh=12+R()*24|0;x.fillStyle=R()<.5?'#21405a':'#2f5f78';x.fillRect(a,44-hh,10,hh);x.fillStyle='#ffc83d';for(let b=3;b<hh-3;b+=5)if(R()<.6)x.fillRect(a+2+(R()<.5?0:3),44-hh+b,2,2);}});
 bx(4.1,2.4,.12,-4.4,2.75,-5.96,'#d18652');{const m=new THREE.Mesh(new THREE.PlaneGeometry(3.8,2.1),city);m.position.set(-4.4,2.75,-5.88);s.add(m);}bx(.1,2.1,.1,-4.4,2.75,-5.85,'#d18652');
 }
 // three desks
 const desk=(x,z,m)=>{put(F+'table_medium_long',x,z,0,1);bx(1.55,1.05,.12,x-.2,1.78,z-.42,'#0e1a2b');const p=new THREE.Mesh(new THREE.PlaneGeometry(1.4,.88),m);p.position.set(x-.2,1.78,z-.35);s.add(p);bx(.2,.3,.2,x-.2,1.12,z-.45,'#6b7a8c');bx(.95,.06,.32,x-.2,1.04,z+.22,'#c5d2d6');bx(.42,.03,.52,x+1,1.03,z+.05,'#fff');};
 if(!only){desk(-4.9,-3.5,dark?off:logs);desk(-.2,-3.5,dark?off:code);desk(4.5,-3.5,dark?off:tests);}
 const bot=(k,m,x,z,r,sc=.95)=>{const o=agent(k,m);o.position.set(x,0,z);o.rotation.y=r*Math.PI/180;o.scale.setScalar(sc);s.add(o);};
 const SPOT={scout:[-4.6,-1.7,18,.95],quill:[.1,-1.55,40,1.05],ledger:[4.8,-1.6,34,1]};
 if(only&&only!=='you')bot(only,mood,...SPOT[only]);
 const who=async(id,x,z,r,cl,t)=>{const o=await person(id,cl,t);o.position.set(x,0,z);o.rotation.y=r*Math.PI/180;s.add(o);}; if(only==='you')jobs.push(who('you',1.5,2.0,-150,'Idle',.4));
 if(!only){put(F+'rug_rectangle_B',-2.6,3.0,90,1.35);put(F+'couch_pillows',-2.6,4.7,180,1);put(F+'table_low',-2.6,2.6,0,.9);put(F+'armchair_pillows',-5.6,2.9,90);put(F+'lamp_standing',-7.1,-.9);put(F+'lamp_standing',7.1,-4.9);put(F+'cactus_medium_A',-7,-4.9,0,1.4);put(F+'cactus_medium_B',7,4.6,0,1.4);put(F+'cabinet_medium_decorated',5.4,4.8,180,1);put(F+'cactus_small_A',7.1,.8,0,1.6);
 // street outside
 {const m=new THREE.Mesh(new THREE.PlaneGeometry(120,120),M('#33506a'));m.rotation.x=-Math.PI/2;m.position.y=-.76;m.receiveShadow=true;s.add(m);}
 for(let i=-6;i<9;i++)put(C+'road_straight',i*6.4-1.6,11.6,90,3.2,-.9);for(let i=-7;i<9;i++)if(i!==2)put(C+'road_straight',13.5,i*6.4-1.2,0,3.2,-.9);
 put(C+'car_taxi',-4,12.9,90,3.1,-.6);put(C+'car_sedan',12.2,-6,180,3.1,-.6);put(C+'streetlight',10.6,-1.6,0,4,-.76);put(C+'streetlight',-9.8,8.6,0,4,-.76);
 for(const [n,x,z,r] of [['building_A_withoutBase',-14,-5,90],['building_D_withoutBase',-14,4,90],['building_G_withoutBase',-7,-13,0],['building_C_withoutBase',1,-13,0],['building_H_withoutBase',20,-9,-90],['building_E_withoutBase',24,2,-90],['building_B_withoutBase',-14,-13,0]])put(C+n,x,z,r,3.4,-.76);
 for(const [x,z,k] of [[9.6,-7.4,'A'],[9.8,3.4,'B'],[-10,9.6,'A'],[3.6,8.4,'B']])put('medieval/tree_single_'+k,x,z,x*40,2.8,-.76);
 }
 if(only){const f=new THREE.Mesh(new THREE.PlaneGeometry(40,40),new THREE.ShadowMaterial({opacity:.38}));f.rotation.x=-Math.PI/2;f.position.y=.01;f.receiveShadow=true;s.add(f);}
 await Promise.all(jobs);
 s.add(new THREE.HemisphereLight(dark?'#5d7fb8':'#a8c6ee',dark?'#141a2c':'#4a3f5a',dark?.62:1.5));sun(s,{pos:[9,18,13],color:dark?'#8fb0ff':'#bcd2ff',power:dark?.8:1.35,area:24});
 for(const [x,y,z,c,i,d] of dark?[[1.5,1.7,1.2,'#ffb45c',26,6.5],[10.6,4.4,-1.6,'#ffcf8a',10,7]]:[[-7.1,2.9,-.9,'#ffb45c',30,9],[7.1,2.9,-4.9,'#ffb45c',30,9],[-2.6,4.2,1.8,'#ffcf8a',34,11],[3,4.4,1.2,'#ffcf8a',30,11],[-5.1,2.2,-2.6,'#8ff0d4',7,5],[-.4,2.2,-2.6,'#8fb8ff',7,5],[4.3,2.2,-2.6,'#a8f0b0',7,5],[-6.8,2.5,2.9,'#ffd27a',8,6],[10.6,4.4,-1.6,'#ffcf8a',26,9],[-9.8,4.4,8.6,'#ffcf8a',22,9]]){const p=new THREE.PointLight(c,i,d,1.7);p.position.set(x,y,z);s.add(p);}
 const cam=iso(+(q.get('z')||7.35),w,h,[1,.92,1.12],[-.35,.75,.1]);if(only){S.r.setClearColor(0,0);S.r.render(s,cam);}else finish(S,cam,{ao:1,radius:.7,bloom:.16,threshold:.96});
 document.querySelectorAll('[data-at]').forEach(e=>{const [x,y]=toScreen(e.dataset.at.split(',').map(Number),cam,w,h);e.style.left=x+'px';e.style.top=y+'px';});document.body.dataset.pos=JSON.stringify(Object.fromEntries(Object.entries({scout:[-4.6,2.9,-1.7],quill:[.1,3.1,-1.55],ledger:[4.8,2.9,-1.6],you:[1.5,2.5,2]}).map(([k,v])=>[k,toScreen(v,cam,w,h).map((n,i)=>+(n/(i?h:w)*100).toFixed(2))])));console.log('POS',document.body.dataset.pos);document.title='done';
})().catch(e=>{document.title='fail';console.log(e.stack)});
