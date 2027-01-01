const path=require('node:path'),{createHash,randomUUID}=require('node:crypto');const {probe,loginProbe}=require('./autofill-scripts.cjs');const {probeScript}=require('./autofill-fields.cjs');const {cardLabel}=require('./wallet.cjs');const {fillScript}=require('./login-scripts.cjs');const {strongFillScript}=require('./autofill-scripts.cjs');const {translate}=require('./locales.js');
// 0.72: the site a host belongs to (its registrable domain), so a password saved on login.example.com is offered on
// www.example.com too. Two-part country suffixes (co.uk, com.tr) and hosting domains where every subdomain belongs to
// someone else (github.io, vercel.app…) keep one more label. IP addresses and single labels match only themselves.
const SHARED=new Set(['github.io','gitlab.io','vercel.app','netlify.app','pages.dev','workers.dev','herokuapp.com','web.app','firebaseapp.com','appspot.com','blogspot.com','azurewebsites.net','cloudfront.net','amazonaws.com','glitch.me','onrender.com','fly.dev','wixsite.com','myshopify.com','ngrok.io','ngrok-free.app','surge.sh','neocities.org','wordpress.com','substack.com','notion.site','webflow.io','framer.app','framer.website','carrd.co','translate.goog','replit.app','repl.co','deno.dev','railway.app','bitbucket.io','readthedocs.io','sharepoint.com','my.salesforce.com','zendesk.com','atlassian.net','herokuapp.com','tumblr.com','weebly.com','squarespace.com','duckdns.org','dyndns.org','no-ip.org','ddns.net']);
// The Public Suffix List (tldts, part of the ad blocker) knows many more of both; the narrower answer counts.
const suffixes=(()=>{try{return require('tldts-experimental');}catch{return null;}})();
function siteKey(host){host=String(host||'').toLowerCase().replace(/\.$/,'');if(!host||/^[\d.]+$/.test(host)||host.includes(':')||!host.includes('.'))return host;const parts=host.split('.');
 let keep=2;const two=parts.slice(-2).join('.'),three=parts.slice(-3).join('.');
 if(SHARED.has(two)||SHARED.has(three)&&parts.length>3)keep=SHARED.has(three)?4:3;else if(parts.at(-1).length===2&&/^(co|com|net|org|gov|edu|ac|gen|biz|info|k12|ltd|plc|me|nhs|web|bel|av|tv|nom|or|ne|go|mil|sch|police|tel|pol|dr|bbs)$/.test(parts.at(-2)))keep=3;
 const own=parts.slice(-keep).join('.');let listed=null;try{listed=suffixes?.getDomain(host,{allowPrivateDomains:true});}catch{}return listed&&listed.length>own.length?listed:own;}
const hostOf=origin=>{try{return new URL(origin).hostname;}catch{return '';}};
const digest=entry=>createHash('sha256').update(JSON.stringify(entry)).digest('hex');
// `paused(tab)`: nothing is offered or filled in this tab for now. An agent is using it (agent-access.cjs), and its
// clicks and key presses look like the person's.
function createAutofill({WebContentsView,ipcMain,window,activeTab,readVault,wallet,settings,nativeTheme,isOverlay,fillCard,fillContact,strongPassword,useStrongPassword,paused=()=>false}){
 const t=key=>translate(settings.language,key);
 let view=null,loading=null,current=null,generation=0,idleTimer,expireTimer;const autoShown=new Set();
 const page=path.join(__dirname,'autofill.html');
 const trusted=event=>!!view&&event.sender===view.webContents&&event.senderFrame===view.webContents.mainFrame;
 function dismiss(){generation++;clearTimeout(expireTimer);const old=current;current=null;if(old&&!old.wc.isDestroyed())old.wc.send('prism-autofill-visibility',false);if(view)view.setVisible(false);clearTimeout(idleTimer);idleTimer=setTimeout(destroy,15000);idleTimer.unref?.();}
 function destroy(){clearTimeout(idleTimer);clearTimeout(expireTimer);if(view){try{window()?.contentView.removeChildView(view);view.webContents.close();}catch{}view=null;loading=null;}}
 async function ensure(){if(!view){view=new WebContentsView({webPreferences:{preload:path.join(__dirname,'autofill-preload.cjs'),nodeIntegration:false,contextIsolation:true,sandbox:true}});view.setBackgroundColor('#00000000');view.setBorderRadius(require('./corners.cjs').corners.window);view.setVisible(false);window().contentView.addChildView(view);view.webContents.setWindowOpenHandler(()=>({action:'deny'}));view.webContents.on('will-navigate',e=>e.preventDefault());loading=require('./load-ready.cjs').whenUsable(view.webContents,()=>view.webContents.loadFile(page));}await loading;}
 function valid(c){const t=activeTab();return !!c&&t===c.tab&&!paused(t)&&(t.space!=='private'||settings.privatePasswords)&&settings.autofillSuggestions&&!isOverlay()&&t.view?.webContents===c.wc&&!c.wc.isDestroyed()&&t.navigationVersion===c.version&&c.wc.getURL()===c.url&&Date.now()<c.expires;}
 async function focus(event,auto=false){const tab=activeTab();if(tab&&paused(tab)){if(current?.tab===tab)dismiss();return;}if(!tab||tab.space==='private'&&!settings.privatePasswords||!settings.autofillSuggestions||isOverlay()||event.sender!==tab.view?.webContents||event.senderFrame!==event.sender.mainFrame)return;// 0.60: auto (a sign-in form came on screen) shows the picker once per page and never over one already showing.
 if(auto&&current)return;const wc=event.sender,url=wc.getURL(),version=tab.navigationVersion,once=wc.id+':'+version+':'+url;if(auto&&autoShown.has(once))return;
 dismiss();const gen=generation;if(!url.startsWith('https://'))return;let field=await wc.executeJavaScriptInIsolatedWorld(999,[{code:auto?loginProbe:probe}]);
 if(auto){if(!field||field.filled)return;autoShown.add(once);if(autoShown.size>300)autoShown.delete(autoShown.values().next().value);}
 // Saved logins for the page: its own origin first, then (0.72) the same site's other subdomains, named under each row.
 const logins=origin=>{const vault=readVault(),site=siteKey(hostOf(origin)),same=vault.filter(e=>e.origin===origin),related=vault.filter(e=>e.origin!==origin&&e.origin?.startsWith('https://')&&siteKey(hostOf(e.origin))===site);
  return [...same.map((e,i)=>({id:randomUUID(),label:e.username||'Account without a username',detail:auto&&i===0?'Fill this account':'Saved password',fingerprint:digest(e)})),...related.map((e,i)=>({id:randomUUID(),label:e.username||'Account without a username',detail:auto&&!same.length&&i===0?'Fill this account':t('Saved for {site}').replace('{site}',hostOf(e.origin)),fingerprint:digest(e)}))];};
 // An email box outside a sign-in form, with no saved login, is a contact field (a checkout, a booking).
 if(!auto&&field?.kind==='login'&&!field.passwordForm&&!logins(field.origin).length)field=null;
 // 0.56: card fields are also found by their name, label or placeholder, not only by autocomplete=cc-*. 0.72: and
 // contact fields, by the same finder.
 if(!auto&&(!field||field.kind==='card')){const card=tab.space==='private'?null:await wc.executeJavaScriptInIsolatedWorld(999,[{code:probeScript}]);field=card||null;}
 if(gen!==generation||tab!==activeTab()||wc.isDestroyed()||wc.getURL()!==url||version!==tab.navigationVersion||!field||field.origin!==new URL(url).origin)return;
 // 0.72 "Use Strong Password" on sign-up forms (never in Private, which saves no passwords). The password is made now
 // and shown only in this panel; the page gets it when the person picks the row.
 let password=null;if(field.kind==='new'){if(tab.space==='private'||!strongPassword||settings.offerSavePasswords===false)return;password=strongPassword();}
 const entries=field.kind==='new'?[{id:randomUUID(),label:t('Use Strong Password'),detail:password}]
  :field.kind==='card'?wallet.list().filter(row=>!row.expired).map(row=>({id:row.id,label:cardLabel(row),detail:row.name+' · '+String(row.month).padStart(2,'0')+'/'+String(row.year).slice(-2)}))
  :field.kind==='contact'?(wallet.addresses?.()||[]).map(a=>({id:a.id,label:a.label,detail:a.detail||'Contact'}))
  :logins(field.origin);if(!entries.length)return;
 const c={tab,wc,url,version,auto,kind:field.kind,origin:field.origin,password,rows:entries.slice(0,30),expires:Date.now()+30000,selected:-1};await ensure();if(gen!==generation||!valid(c))return;clearTimeout(idleTimer);current=c;
 const bounds=tab.view.getBounds(),zoom=wc.getZoomFactor(),rect=field.rect,width=310,height=Math.min(auto?300:280,98+c.rows.length*48+(auto&&c.rows.length>1?24:0)+(c.kind==='new'?14:0)),[w,h]=window().getContentSize();const x=Math.max(0,Math.min(w-width,bounds.x+rect.x*zoom));let y=bounds.y+(rect.y+rect.height)*zoom+5;if(y+height>h)y=Math.max(44,bounds.y+rect.y*zoom-height-5);view.setBounds({x:Math.round(x),y:Math.round(y),width,height});window().contentView.addChildView(view);view.webContents.send('autofill-rows',{language:settings.language,origin:c.origin,kind:c.kind,auto,dark:nativeTheme.shouldUseDarkColors,rows:c.rows.map(({fingerprint,...row})=>row)});view.setVisible(true);wc.send('prism-autofill-visibility',true);expireTimer=setTimeout(dismiss,30000);expireTimer.unref?.();}
 async function choose(id){const c=current;if(!valid(c))return dismiss();const row=c.rows.find(r=>r.id===id);if(!row)return dismiss();
  // Cards: main.cjs asks for Touch ID, checks the page again and fills the card's frame (fillCard).
  if(c.kind==='card'){dismiss();c.wc.send('prism-autofill-filled');return fillCard?.(c.tab,c.wc.mainFrame,id,{url:c.url,version:c.version});}
  // Contacts need no Touch ID, like Safari; main.cjs fills the form around the field and says what it did.
  if(c.kind==='contact'){dismiss();c.wc.send('prism-autofill-filled');c.wc.focus();return fillContact?.(c.tab,c.wc.mainFrame,id);}
  // The strong password goes into the form's new-password fields and is saved in Prism right away, so it is never lost
  // when the site signs up with script and no form is sent.
  if(c.kind==='new'){const field=await c.wc.executeJavaScriptInIsolatedWorld(999,[{code:probe}]);if(!valid(c)||field?.kind!=='new'||field.origin!==c.origin)return dismiss();dismiss();c.wc.send('prism-autofill-filled');c.wc.focus();
   const filled=await c.wc.executeJavaScriptInIsolatedWorld(999,[{code:strongFillScript(c.password)}]);if(filled?.filled&&filled.origin===c.origin)return useStrongPassword?.(c.tab,{origin:c.origin,username:filled.username||'',password:c.password});return;}
  const entry=readVault().find(e=>digest(e)===row.fingerprint);if(!entry||digest(entry)!==row.fingerprint)return dismiss();const field=await c.wc.executeJavaScriptInIsolatedWorld(999,[{code:c.auto?loginProbe:probe}]);if(!valid(c)||!field||field.kind!==c.kind||field.origin!==c.origin)return dismiss();dismiss();c.wc.send('prism-autofill-filled');c.wc.focus();await c.wc.executeJavaScriptInIsolatedWorld(999,[{code:fillScript(entry,c.origin)}]);}
 const onFocus=e=>focus(e).catch(()=>dismiss());const onLogin=e=>focus(e,true).catch(()=>{});const onDismiss=e=>{if(current&&e.sender===current.wc&&e.senderFrame===e.sender.mainFrame)dismiss();};const onKey=(e,key)=>{const c=current;if(!valid(c)||e.sender!==c.wc||e.senderFrame!==c.wc.mainFrame)return;if(key==='Enter'){if(c.selected>=0)choose(c.rows[c.selected].id).catch(()=>dismiss());}else if(['ArrowDown','ArrowUp'].includes(key)){c.selected=key==='ArrowUp'&&c.selected<0?c.rows.length-1:(c.selected+(key==='ArrowDown'?1:-1)+c.rows.length)%c.rows.length;view.webContents.send('autofill-selection',c.selected);}};
 const onChoose=(e,id)=>{if(trusted(e))choose(id).catch(()=>dismiss());},onClose=e=>{if(trusted(e))dismiss();};
 for(const [channel,handler]of [['prism-autofill-focus',onFocus],['prism-autofill-login',onLogin],['prism-autofill-dismiss',onDismiss],['prism-autofill-key',onKey],['autofill-choose',onChoose],['autofill-close',onClose]])ipcMain.on(channel,handler);
 return {dismiss,destroy,status:()=>({visible:!!current,rows:current?.rows.map(({fingerprint,...row})=>row)||[]}),view:()=>view};
}
module.exports={createAutofill,siteKey};
