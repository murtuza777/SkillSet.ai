// inline lucide icons: <i data-i="name">
(async()=>{ for(const e of document.querySelectorAll('[data-i]')){ const t=await (await fetch('/node_modules/lucide-static/icons/'+e.dataset.i+'.svg')).text(); const d=document.createElement('div'); d.innerHTML=t.replace(/<!--.*?-->/s,''); const v=d.querySelector('svg'); v.setAttribute('class','i'); e.replaceWith(v);} window.iconsReady=true; })();
