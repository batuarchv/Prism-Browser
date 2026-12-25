// Password Checkup (0.70, password-health.cjs) at the top of Settings → Passwords: leaked, reused and weak passwords.
// Weak and reused show as soon as the pane opens (worked out on this Mac). The leak check runs only when you press
// Check; the main process gets the findings, never this page: no password or hash comes through here.
(()=>{
 const pane=document.querySelector('[data-pane=passwords]');if(!pane)return;
 const t=key=>window.prismLocale?.t?.(key)||key;
 const box=document.createElement('section');box.className='password-checkup';box.setAttribute('aria-labelledby','checkup-title');
 box.innerHTML='<div class="checkup-head"><div><h3 id="checkup-title"></h3><small class="checkup-when" role="status"></small></div><button type="button" class="secondary checkup-run"></button></div><div class="checkup-tiles" role="group"></div><p class="checkup-note"></p><div class="checkup-rows" role="list"></div>';
 (pane.querySelector('.credential-manager')||pane.querySelector('.section-description')).before(box);
 const tiles=box.querySelector('.checkup-tiles'),rows=box.querySelector('.checkup-rows'),run=box.querySelector('.checkup-run'),when=box.querySelector('.checkup-when');
 const KINDS=[['leaked','Leaked','Found in a data breach. Change these first.'],['reused','Reused','Used on more than one site.'],['weak','Weak','Easy to guess.']];
 const REASONS={common:'One of the most used passwords',short:'Shorter than 8 characters',pattern:'A keyboard run or repeated pattern',personal:'Contains your username or the site’s name',simple:'Too simple to resist guessing'};
 let data=null,filter=null,request=0,checking=false;
 const host=origin=>{try{return new URL(origin).host.replace(/^www\./,'');}catch{return origin;}};
 function ago(at){const m=Math.round((Date.now()-at)/60000);if(m<1)return t('Just now');if(m<60)return t('{n} min ago').replace('{n}',m);const h=Math.round(m/60);if(h<48)return t('{n} h ago').replace('{n}',h);return t('{n} days ago').replace('{n}',Math.round(h/24));}
 function chips(item){const out=[];
  if(item.leaked>0)out.push(['leaked',(item.leaked===1?t('Seen in 1 breach'):t('Seen in {n} breaches').replace('{n}',item.leaked.toLocaleString(document.documentElement.lang||undefined)))]);
  if(item.reused>0)out.push(['reused',item.reused===1?t('Also used on 1 other login'):t('Also used on {n} other logins').replace('{n}',item.reused)]);
  if(item.weak)out.push(['weak',t(REASONS[item.weak]||'Weak')]);
  return out;}
 function draw(){
  box.querySelector('#checkup-title').textContent=t('Password Checkup');
  box.querySelector('.checkup-note').textContent=t('Only the first 5 characters of each password’s SHA-1 hash are sent to Have I Been Pwned. Your passwords never leave this Mac.');
  run.disabled=checking||!data?.total;run.textContent=t(checking?'Checking…':data?.checkedAt?'Check again':'Check for leaks');
  box.hidden=!data||!data.total;if(box.hidden)return;
  when.textContent=checking?t('Checking for leaked passwords…'):data.error==='offline'?t('Couldn’t reach Have I Been Pwned. Check your connection and try again.'):data.error==='partial'?t('Some passwords couldn’t be checked. Try again.'):data.checkedAt?t('Checked for leaks {when}').replace('{when}',ago(data.checkedAt).toLowerCase()):t('Not checked for leaks yet');
  tiles.replaceChildren(...KINDS.map(([kind,label,hint])=>{const n=data.counts[kind],pending=kind==='leaked'&&!data.checkedAt&&n===0;const b=document.createElement('button');b.type='button';b.className='checkup-tile';b.dataset.kind=kind;b.dataset.zero=String(!n);b.setAttribute('aria-pressed',String(filter===kind));b.title=t(hint);
   const num=document.createElement('strong');num.textContent=pending?'–':String(n);const name=document.createElement('span');name.textContent=t(label);b.append(num,name);
   b.onclick=()=>{filter=filter===kind?null:kind;draw();};b.disabled=!n;return b;}));
  const list=data.issues.filter(i=>!filter||(filter==='leaked'?i.leaked>0:filter==='reused'?i.reused>0:!!i.weak));
  if(!data.issues.length){const ok=document.createElement('p');ok.className='checkup-ok';ok.append(icon('shield'),document.createTextNode(t(data.checkedAt?'No leaked, reused or weak passwords. Nice.':'No reused or weak passwords.')));rows.replaceChildren(ok);return;}
  rows.replaceChildren(...list.slice(0,100).map(item=>{const row=document.createElement('article');row.className='login-row checkup-row';row.setAttribute('role','listitem');row.dataset.level=item.leaked>0?'leaked':item.reused>0?'reused':'weak';
   const mark=document.createElement('span');mark.className='login-mark';mark.textContent=(host(item.origin)[0]||'?').toUpperCase();mark.setAttribute('aria-hidden','true');
   const text=document.createElement('div');text.className='login-text';const title=document.createElement('strong');title.textContent=host(item.origin);title.title=item.origin;title.translate=false;const account=document.createElement('small');account.textContent=item.username||t('Account without a username');if(item.username)account.translate=false;
   const tags=document.createElement('div');tags.className='checkup-chips';for(const [kind,label] of chips(item)){const c=document.createElement('span');c.className='checkup-chip';c.dataset.kind=kind;c.textContent=label;tags.append(c);}
   text.append(title,account,tags);
   const change=makeButton(t('Change password'),()=>act('password-change-site',item.id),'external');change.className='secondary checkup-change';change.setAttribute('aria-label',t('Change password')+' · '+host(item.origin));
   row.append(mark,text,change);return row;}));}
 async function refresh(){if(typeof panel!=='undefined'&&panel!=='passwords')return;const generation=++request;const result=await window.prism.action('password-health').catch(()=>null);if(generation!==request||!result||result.error)return;data=result;draw();}
 run.onclick=async()=>{if(checking)return;checking=true;draw();const generation=++request;let result=null;try{result=await window.prism.action('password-checkup');}catch{}checking=false;if(generation===request&&result&&!result.error)data=result;draw();};
 const previous=window.refreshPasswordManager;window.refreshPasswordManager=(...args)=>{refresh();return previous?.(...args);};
 let last;window.prism.onState(s=>{if(s.space==='private'){data=null;box.hidden=true;return;}const key=s.passwords?.revision+':'+s.passwords?.progress?.stage;if(key!==last){last=key;refresh();}});
})();
