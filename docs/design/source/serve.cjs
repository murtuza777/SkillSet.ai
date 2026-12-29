const http=require('http'),fs=require('fs'),p=require('path');
const T={'.html':'text/html','.js':'text/javascript','.json':'application/json','.png':'image/png','.gltf':'model/gltf+json','.glb':'model/gltf-binary','.bin':'application/octet-stream','.woff2':'font/woff2','.css':'text/css'};
http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);
 const root=u.startsWith('/assets/')?'/home/user/KayKit-Game-Assets':__dirname; if(u.startsWith('/assets/'))u=u.slice(7);
 const f=p.normalize(p.join(root,u)); if(!f.startsWith(root)){r.writeHead(403);return r.end();}
 fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':T[p.extname(f)]||'application/octet-stream'});r.end(b);});
}).listen(4173,()=>console.log('up'));
