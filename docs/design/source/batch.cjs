// node batch.cjs jobs.json : renders many pages, four at a time, with one browser
const {chromium}=require('playwright'); const fs=require('fs');
(async()=>{ const jobs=JSON.parse(fs.readFileSync(process.argv[2])); const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const work=async()=>{ while(jobs.length){ const [n,w,h,d,u]=jobs.shift(); const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:d}); p.on('pageerror',e=>console.log(n,'ERR',e.message)); p.on('console',m=>{const t=m.text(); if(/POS|rror/.test(t)) console.log(n,t.slice(0,400));});
  await p.goto('http://127.0.0.1:4173/'+u); await p.waitForFunction(()=>document.title==='done'||document.title==='fail',null,{timeout:90000}); await p.screenshot({omitBackground:true,path:`g/${n}.png`,timeout:60000}); const t=await p.title(); if(t!=='done') console.log(n,t); await p.close(); } };
 await Promise.all([work(),work(),work(),work()]); await b.close(); })();
