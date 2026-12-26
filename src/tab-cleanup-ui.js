// Tab clean-up (0.71): while Prism offers to close finished tabs, those rows are dimmed and say why on hover. Clicking
// one of them opens it, which takes it off the list. The rows themselves are drawn by renderer.js; this only marks them.
(()=>{
 if(typeof toolMode!=='undefined'&&toolMode)return;const list=document.getElementById('tabs');if(!list||!window.prism?.onState)return;
 const T=k=>window.prismLocale?.t?.(k)||k;let items=null;
 function mark(){const want=new Map((items||[]).map(x=>[String(x.id),x.reason]));
  for(const row of list.querySelectorAll('[data-motion-id^="tab-"]')){const id=row.dataset.motionId.slice(4),reason=want.get(id);
   if(reason!==undefined){if(row.dataset.cleanup!==reason){row.dataset.cleanup=reason;row.title=T(reason);}}else if(row.dataset.cleanup!==undefined){delete row.dataset.cleanup;row.removeAttribute('title');}}}
 new MutationObserver(()=>{if(items)mark();}).observe(list,{childList:true,subtree:true});
 window.prism.onState(s=>{const next=Array.isArray(s.cleanup)?s.cleanup:null;if(JSON.stringify(next)===JSON.stringify(items))return;items=next;mark();});
})();
