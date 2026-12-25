// Privacy Report (0.64): the top of the Prism Shield pane, like Safari's. How many trackers Shield kept from profiling
// you over the last 7 or 30 days, how many of the sites you visited tried, the trackers seen on the most sites, and
// each site with the trackers it contacted. The numbers come from privacy-report.cjs; nothing leaves this Mac.
(() => {
 const pane=document.querySelector('section[data-pane="blocking"]');if(!pane)return;
 let language='en',span=7,view='sites',timer=null,last=null;
 const TR={'Privacy Report':'Gizlilik Raporu','Last 7 days':'Son 7 gün','Last 30 days':'Son 30 gün','In the last {d} days, Prism Shield prevented {n} trackers from profiling you.':'Son {d} günde Prism Shield, {n} izleyicinin seni profillemesini engelledi.','In the last {d} days, Prism Shield prevented 1 tracker from profiling you.':'Son {d} günde Prism Shield, 1 izleyicinin seni profillemesini engelledi.','of websites you visited contacted trackers':'ziyaret ettiğin sitenin izleyicilere bağlandı','requests stopped':'istek durduruldu','Most contacted tracker':'En çok bağlanılan izleyici','seen on {n} websites':'{n} sitede görüldü','seen on 1 website':'1 sitede görüldü','Websites':'Siteler','Trackers':'İzleyiciler','{n} trackers':'{n} izleyici','1 tracker':'1 izleyici','{n} websites':'{n} site','1 website':'1 site','Show all':'Tümünü göster','Show less':'Daha az göster','Reset report':'Raporu sıfırla','Browse for a while with Shield on and your report fills in here.':'Shield açıkken biraz gezin, raporun burada dolacak.','Kept on this Mac. Only site names are counted, never pages, and nothing from Private.':'Bu Mac’te tutulur. Yalnızca site adları sayılır, sayfalar asla; Gizli’den hiçbir şey alınmaz.','Shield is off, so nothing is being blocked.':'Shield kapalı, şu an hiçbir şey engellenmiyor.','Blocked per day':'Günlük engellenen'};
 const t=k=>{const shared=window.prismLocale?.t?.(k);if(shared&&shared!==k)return shared;return language==='tr'&&TR[k]||k;};
 const fmt=n=>Number(n||0).toLocaleString(language);
 const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
 const card=el('div','privacy-report');card.id='privacy-report';card.setAttribute('aria-labelledby','privacy-report-title');
 const head=el('div','pr-head');const title=el('h3','pr-title');title.id='privacy-report-title';
 const seg=el('div','pr-seg');seg.setAttribute('role','radiogroup');
 const spanButton=(d,label)=>{const b=el('button','',label);b.type='button';b.dataset.span=d;b.setAttribute('role','radio');b.onclick=()=>{span=d;refresh();};return b;};
 const b7=spanButton(7,'Last 7 days'),b30=spanButton(30,'Last 30 days');seg.append(b7,b30);head.append(title,seg);
 const hero=el('div','pr-hero');const glyph=el('span','pr-glyph');glyph.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6Z"/><path d="m8.5 12 2.5 2.5 4.5-5"/></svg>';const lead=el('p','pr-lead');hero.append(glyph,lead);
 const tiles=el('div','pr-tiles');const tile=()=>{const d=el('div','pr-tile'),n=el('strong'),l=el('span');d.append(n,l);tiles.append(d);return {n,l};};const tPercent=tile(),tBlocked=tile();
 const chart=el('div','pr-chart');chart.setAttribute('role','img');
 const top=el('div','pr-top');
 const tabs=el('div','pr-tabs');const tabButton=(v,label)=>{const b=el('button','',label);b.type='button';b.dataset.view=v;b.onclick=()=>{view=v;expanded=false;render();};return b;};const vSites=tabButton('sites','Websites'),vTrackers=tabButton('trackers','Trackers');tabs.append(vSites,vTrackers);
 const list=el('ul','pr-list');let expanded=false;const more=el('button','pr-more');more.type='button';more.onclick=()=>{expanded=!expanded;render();};
 const empty=el('p','pr-empty');const foot=el('div','pr-foot');const note=el('small','pr-note');const reset=el('button','pr-reset');reset.type='button';reset.onclick=async()=>{reset.disabled=true;await window.prism.action('privacy-report-reset').catch(()=>{});reset.disabled=false;refresh();};foot.append(note,reset);
 card.append(head,hero,tiles,chart,top,tabs,list,more,empty,foot);
 // Right under the pane's title and description, above Shield's switches.
 const anchor=pane.querySelector('.section-description')||pane.querySelector('h2');anchor?anchor.after(card):pane.prepend(card);
 function favicon(site){const i=el('span','pr-site-icon',site[0]?.toUpperCase()||'·');return i;}
 function render(){const r=last;title.textContent=t('Privacy Report');b7.textContent=t('Last 7 days');b30.textContent=t('Last 30 days');vSites.textContent=t('Websites');vTrackers.textContent=t('Trackers');reset.textContent=t('Reset report');note.textContent=t('Kept on this Mac. Only site names are counted, never pages, and nothing from Private.');
  for(const b of [b7,b30])b.setAttribute('aria-checked',String(Number(b.dataset.span)===span));for(const b of [vSites,vTrackers])b.setAttribute('aria-pressed',String(b.dataset.view===view));
  if(!r)return;const has=r.trackers>0;
  lead.replaceChildren();const sentence=t(r.trackers===1?'In the last {d} days, Prism Shield prevented 1 tracker from profiling you.':'In the last {d} days, Prism Shield prevented {n} trackers from profiling you.').replace('{d}',r.span);const [a,b]=sentence.split('{n}');lead.append(a);if(b!==undefined){lead.append(el('strong','',fmt(r.trackers)),b);}
  tPercent.n.textContent=r.percent+'%';tPercent.l.textContent=t('of websites you visited contacted trackers');tBlocked.n.textContent=fmt(r.blocked);tBlocked.l.textContent=t('requests stopped');
  const peak=Math.max(1,...r.days.map(d=>d.blocked));chart.replaceChildren(...r.days.map(d=>{const bar=el('span','pr-bar');bar.style.setProperty('--h',Math.max(d.blocked?6:2,Math.round(d.blocked/peak*100))+'%');const [y,m,dd]=d.day.split('-').map(Number);bar.title=new Date(y,m-1,dd).toLocaleDateString(language,{weekday:'short',day:'numeric',month:'short'})+' · '+fmt(d.blocked);return bar;}));chart.classList.toggle('dense',r.span===30);chart.setAttribute('aria-label',t('Blocked per day'));
  const best=r.topTrackers[0];top.hidden=!best;if(best){top.replaceChildren(el('span','pr-top-label',t('Most contacted tracker')),el('strong','',best.domain),el('span','pr-top-detail',t(best.sites===1?'seen on 1 website':'seen on {n} websites').replace('{n}',fmt(best.sites))));}
  const rows=view==='sites'?r.bySite.map(s=>({name:s.site,detail:t(s.count===1?'1 tracker':'{n} trackers').replace('{n}',fmt(s.count)),sub:s.trackers.slice(0,4).join(', ')+(s.trackers.length>4?'…':'')})):r.topTrackers.map(x=>({name:x.domain,detail:t(x.sites===1?'1 website':'{n} websites').replace('{n}',fmt(x.sites)),sub:''}));
  const shown=expanded?rows:rows.slice(0,6);list.replaceChildren(...shown.map(row=>{const li=el('li');const text=el('span','pr-row-text');text.append(el('strong','',row.name));if(row.sub)text.append(el('small','',row.sub));li.append(favicon(row.name),text,el('span','pr-count',row.detail));return li;}));
  more.hidden=rows.length<=6;more.textContent=t(expanded?'Show less':'Show all');
  for(const x of [hero,seg,tiles,chart,tabs,list,foot])x.hidden=!has;if(!has)more.hidden=true;empty.hidden=has;empty.textContent=t(card.dataset.off==='1'?'Shield is off, so nothing is being blocked.':'Browse for a while with Shield on and your report fills in here.');reset.hidden=!has;}
 async function refresh(){if(pane.hidden)return;try{const r=await window.prism.action('privacy-report',{span});if(r&&Array.isArray(r.days)){last=r;render();}}catch{}}
 // Fresh numbers when the pane opens, then every 15 seconds while it stays open.
 new MutationObserver(()=>{clearInterval(timer);timer=null;if(!pane.hidden){refresh();timer=setInterval(refresh,15000);}}).observe(pane,{attributes:true,attributeFilter:['hidden']});
 window.prism.onState(s=>{const lang=s.settings?.language||'en',off=s.blocking&&!s.blocking.enabled?'1':'0';if(lang!==language||off!==card.dataset.off){language=lang;card.dataset.off=off;render();}});
 render();if(!pane.hidden)refresh();
})();
