const fs=require('node:fs');const path=require('node:path');const {dialog}=require('electron');const {credential,importRows,mergeCredentials}=require('./password-data.cjs');
const {captureScript,fillScript}=require('./login-scripts.cjs');
function createPasswords({app,window,settings,readVault,writeVault,importVault=writeVault,activeTab,emit,dialogs=dialog,customPicker=false,confirm=null,ask=null,never=()=>{},openApple=null,trash=null,fetch=null,forget=()=>{}}){
 let count=null,busy=false,importBusy=false,progress={stage:'idle',message:'Choose an exported password CSV to begin.'};
 async function updateProgress(stage,message,extra={}){progress={stage,message,...extra};emit();await new Promise(resolve=>setImmediate(resolve));}const prompted=new Set();
 const manager=require('./credential-manager.cjs').createCredentialManager({read,write,emit,canMutate:()=>!busy&&!importBusy&&activeTab()?.space!=='private',confirmDelete:async entry=>(await dialogs.showMessageBox(window(),{message:'Delete this saved login?',detail:entry.origin+'\n'+entry.username,buttons:['Cancel','Delete'],defaultId:0,cancelId:0})).response===1});
 function status(){return {...manager.status(),progress,importBusy,message:count===null?'Logins are encrypted using macOS Keychain.':`${count} saved logins · encrypted using macOS Keychain.`};}
 function read(){const entries=readVault();count=entries.length;return entries;}
 // Returns the vault's save, so a caller that waits learns whether it reached the disk.
 function write(entries){const saved=writeVault(entries);count=entries.length;emit();return saved;}
 async function confirmSave(entry){if(importBusy)return {error:'Wait for the password import to finish.'};const old=read();const prior=old.find(e=>e.origin===entry.origin&&e.username===entry.username);if(prior?.password===entry.password)return {message:'This login is already saved.'};// 0.50: the Liquid Glass "Save password?" panel (src/password-save.cjs) when there is one; the person may change the
 // username and password there first. Without it (tests, other systems), the plain question.
 if(ask){const reply=await ask({origin:entry.origin,username:entry.username,password:entry.password,update:!!prior});if(reply?.action==='never'){never(entry.origin);return;}if(reply?.action!=='save')return;const edited=credential({origin:entry.origin,username:reply.username,password:reply.password});if(!edited)return {error:'Enter a password to save this login.'};entry=edited;}
 else{const answer=await dialogs.showMessageBox(window(),{type:'question',message:prior?'Update this saved password?':'Save this login in Prism?',detail:`${entry.origin}\n${entry.username||'Account without a username'}\n\nStored encrypted on this Mac. This does not sync with Apple Passwords.`,buttons:['Not now',prior?'Update password':'Save password'],defaultId:0,cancelId:0});if(answer.response!==1)return;}if(importBusy)return {error:'A password import started. Try saving again after it finishes.'};const latest=read(),now=latest.find(e=>e.origin===entry.origin&&e.username===entry.username),before=old.find(e=>e.origin===entry.origin&&e.username===entry.username);if(JSON.stringify(now)!==JSON.stringify(before))return {error:'This login changed while the dialog was open. Try again.'};await write(mergeCredentials(latest,[entry]));return {message:'Login saved in Prism.'};}
 async function saveCurrent(tab){if(tab?.space==='private')return {error:'Password vault is disabled in Private.'};if(!tab?.view)return {error:'Open a sign-in form first.'};const wc=tab.view.webContents;const url=wc.getURL(),version=tab.navigationVersion;if(!url.startsWith('https://'))return {error:'Only HTTPS logins can be saved.'};const value=await wc.executeJavaScriptInIsolatedWorld(999,[{code:captureScript}]);if(wc.isDestroyed()||wc.getURL()!==url||tab.navigationVersion!==version||tab!==activeTab())return {error:'The page changed. Try again.'};const entry=credential(value);if(!entry||entry.origin!==new URL(url).origin)return {error:'Enter a username and password in a single sign-in form first.'};return confirmSave(entry);}
 // 0.72 "Use Strong Password": saved the moment it goes into the page, under the account name the form holds then (maybe
 // none yet). The sign-up that follows names the account: that row then takes the name (adopt) instead of a second one.
 async function saveGenerated(value){if(importBusy)return {error:'Wait for the password import to finish.'};const entry=credential(value);if(!entry)return;
  // This account already has a password here: the site may not have taken the new one yet, so the old one is only replaced
  // when the person says so.
  if(read().some(e=>e.origin===entry.origin&&e.username===entry.username&&e.password!==entry.password)){if(busy)return;busy=true;try{return await confirmSave(entry);}finally{busy=false;}}
  await write(mergeCredentials(read(),[entry]));return {message:'Strong password saved in Prism.'};}
 async function adopt(entry){if(!entry.username)return false;const rows=read(),blank=rows.find(e=>e.origin===entry.origin&&!e.username&&e.password===entry.password);if(!blank)return false;
  forget([{origin:entry.origin,username:''}]);await write(mergeCredentials(rows.filter(e=>e!==blank),[entry]));return true;}
 async function offer(tab,value,sourceURL){if(!settings.offerSavePasswords||busy||importBusy||tab!==activeTab()||!tab.view)return;const wc=tab.view.webContents;const entry=credential(value);if(entry&&entry.origin===new URL(sourceURL).origin&&await adopt(entry).catch(()=>false))return {message:'Login saved in Prism.'};if(!entry||entry.origin!==new URL(sourceURL).origin||prompted.has(wc.id+':'+tab.navigationVersion)||(settings.neverSavePasswords||[]).includes(entry.origin))return;prompted.add(wc.id+':'+tab.navigationVersion);if(prompted.size>200)prompted.delete(prompted.values().next().value);busy=true;try{return await confirmSave(entry);}finally{busy=false;}}
 // Sign-in forms can live in a frame from the login's own site (Apple Account: account.apple.com embeds the form from
 // idmsa.apple.com). A saved login is offered for the page or such a frame, filled only into the frame of its exact
 // origin, and only after Touch ID (confirm). Prism never submits the form.
 // Private can fill saved passwords when Settings → Passwords allows it (0.35); it never saves new ones.
 async function fill(tab,pick){if(tab?.space==='private'&&!settings.privatePasswords)return {error:'Password vault is disabled in Private.'};if(!tab?.view)return {error:'Open a sign-in page first.'};const wc=tab.view.webContents;const originalURL=wc.getURL(),version=tab.navigationVersion;if(!originalURL.startsWith('https://'))return {error:'Passwords can only be filled on HTTPS pages.'};
  const originOf=f=>{try{const u=new URL(f.url);return u.protocol==='https:'?u.origin:null;}catch{return null;}};
  const main=wc.mainFrame||{url:originalURL},frames=[main,...(wc.mainFrame?.framesInSubtree||[]).filter(f=>f!==main)].filter(originOf),rows=read();
  // An account picked by name is that one or none, also when it belongs to a sign-in frame of another site.
  const picked=pick&&frames.some(f=>originOf(f)===pick.origin)&&rows.find(e=>e.origin===pick.origin&&e.username===pick.username);if(pick&&!picked)return {error:'That login is no longer saved for this page.'};
  const origin=picked?picked.origin:[...new Set(frames.map(originOf))].find(o=>rows.some(e=>e.origin===o));const matches=origin?rows.filter(e=>e.origin===origin):[];
  if(!matches.length){window().webContents.send('open-panel','passwords');return {message:'No saved login matches this website. Import from Apple Passwords, or enter a login and save it.'};}
 let entry=matches[0];if(picked)entry=picked;else if(matches.length>1&&customPicker){entry=await manager.choose(origin,matches);}else if(matches.length>1){const answer=await dialogs.showMessageBox(window(),{type:'question',message:'Choose a saved login',detail:origin,buttons:['Cancel',...matches.slice(0,12).map(e=>e.username||'Saved account')],defaultId:0,cancelId:0});entry=matches.slice(0,12)[answer.response-1];}if(!entry)return;
  // 0.60: no Touch ID before filling a saved password (the unlock step); Private still asks, as Settings says.
  if(confirm&&tab.space==='private'&&!await confirm(`sign in to ${new URL(entry.origin).hostname}`))return;
  if(wc.isDestroyed()||wc.getURL()!==originalURL||tab.navigationVersion!==version||tab!==activeTab())return {error:'The page changed. Try again.'};
  const frame=frames.find(f=>!f.isDestroyed?.()&&originOf(f)===entry.origin);if(!frame)return {error:'The sign-in form closed. Try again.'};
  const filled=frame===main?await wc.executeJavaScriptInIsolatedWorld(999,[{code:fillScript(entry)}]):await frame.executeJavaScript(fillScript(entry));
  return {message:filled==='username'?'Username filled. Continue to the password step, then press the key button again.':filled?'Login filled. Review the form and sign in.':'No unambiguous sign-in fields found.'};}
 // Folders a Passwords export is likely saved to, newest-looking first.
 function exportDirs(){const dirs=[];for(const key of ['downloads','desktop','home'])try{const p=app?.getPath?.(key);if(p&&!dirs.includes(p))dirs.push(p);}catch{}return dirs;}
 // The newest CSV in those folders that was saved after `since` and parses as a password export. Reads no file
 // older than the export and stops at the first match, so an unrelated CSV in Downloads is never touched.
 async function findExport(since){
  const found=[];
  for(const dir of exportDirs()){let names=[];try{names=await fs.promises.readdir(dir);}catch{continue;}
   for(const name of names){if(!/\.csv$/i.test(name))continue;const file=path.join(dir,name);let st;try{st=await fs.promises.stat(file);}catch{continue;}if(st.isFile()&&st.mtimeMs>=since&&st.size<=20*1024*1024)found.push({file,name,mtime:st.mtimeMs});}}
  found.sort((a,b)=>b.mtime-a.mtime);
  for(const c of found){try{const {entries}=importRows(await fs.promises.readFile(c.file,'utf8'));if(entries.length)return {file:c.file,name:c.name};}catch{}}
  return null;
 }
 // The plaintext export holds every password in the clear. After importing, offer to move it to the Trash.
 async function offerCleanup(file,name){if(!trash||!file)return;const answer=await dialogs.showMessageBox(window(),{type:'warning',message:`Move “${name}” to the Trash?`,detail:'The file you exported holds your passwords in readable text. Prism copied them into its encrypted vault, so the file is no longer needed.',buttons:['Keep file','Move to Trash'],defaultId:1,cancelId:0});if(answer.response!==1)return;try{await trash(file);}catch{}}
 // Shared import: `preset.file` skips the picker (used by the guided Apple Passwords flow); otherwise ask for a file.
 // 0.1 Beta: export, so logins can always leave Prism. A CSV in Chrome's columns (name,url,username,password,note), which
 // Chrome, Safari, Apple Passwords, Firefox, 1Password and Bitwarden import. main.cjs asks for Touch ID first.
 // The values are written exactly as they are: this file is for another password manager, and a character added to keep a
 // spreadsheet from reading “=…” as a formula would change the password.
 function csvCell(v){const s=String(v??'');return /[",\n\r]/.test(s)||/^[=+\-@\t]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;}
 function toCSV(entries){return 'name,url,username,password,note\n'+entries.map(e=>{let host='';try{host=new URL(e.origin).hostname;}catch{}return [host,e.origin,e.username,e.password,e.note||''].map(csvCell).join(',');}).join('\n')+'\n';}
 async function exportCSV(){if(importBusy)return {error:'Wait for the password import to finish.'};const entries=read();if(!entries.length)return {error:'There are no saved passwords to export.'};
  const warn=await dialogs.showMessageBox(window(),{type:'warning',message:`Export ${entries.length} passwords?`,detail:'The file is not encrypted: anyone who opens it can read your passwords. Import it where you need it, then move it to the Trash.',buttons:['Cancel','Export…'],defaultId:1,cancelId:0});if(warn.response!==1)return {cancelled:true};
  const r=await dialogs.showSaveDialog(window(),{defaultPath:require('node:path').join(app.getPath('downloads'),'Prism Passwords.csv'),filters:[{name:'CSV',extensions:['csv']}]});if(r.canceled||!r.filePath)return {cancelled:true};
  require('node:fs').writeFileSync(r.filePath,toCSV(entries),{mode:0o600});return {exported:entries.length,file:r.filePath};}
 async function importCSV(preset){
 if(importBusy)return {error:'A password import is already in progress.'};importBusy=true;
 let file=preset?.file||null,name=preset?.name||null;
 try{if(!file){await updateProgress('choosing','Choose your password export…');const chosen=await dialogs.showOpenDialog(window(),{title:'Import password CSV from Apple Passwords, Arc or Chrome',properties:['openFile'],filters:[{name:'Password CSV',extensions:['csv']}]});if(chosen.canceled){await updateProgress('canceled','Import canceled. Nothing changed.');return;}file=chosen.filePaths[0];name=path.basename(file);}
 await updateProgress('validating','Reading and validating the export…');if((await fs.promises.stat(file)).size>20*1024*1024)throw Error('Password CSV must be smaller than 20 MB.');const {entries,skipped}=importRows(await fs.promises.readFile(file,'utf8'));if(!entries.length)throw Error('No valid HTTPS logins found.');
 const existing=read(),keys=new Set(existing.map(e=>e.origin+'\0'+e.username)),added=entries.filter(e=>!keys.has(e.origin+'\0'+e.username)).length,updated=entries.length-added;
 await updateProgress('review',`${entries.length} logins ready · ${skipped} unsupported rows`,{total:entries.length,skipped});const answer=await dialogs.showMessageBox(window(),{type:'question',message:`Import ${entries.length} logins${name?` from “${name}”`:''}?`,detail:`${added} new, ${updated} updated. ${skipped} unsupported rows will be skipped. An encrypted backup supports Undo.`,buttons:['Cancel','Import passwords'],defaultId:0,cancelId:0});if(answer.response!==1){await updateProgress('canceled','Import canceled. Nothing changed.');return;}
 await updateProgress('saving','Encrypting and saving your logins…',{total:entries.length,skipped});const next=mergeCredentials(existing,entries);await importVault(next);count=next.length;await updateProgress('complete',`Imported ${entries.length} logins · ${skipped} skipped`,{total:entries.length,skipped});
 importBusy=false;emit();await offerCleanup(file,name);return {message:progress.message};
 }catch(error){await updateProgress('error',error.message);throw error;}finally{importBusy=false;emit();}
 }
 // Guided Apple Passwords import: open the Passwords app, wait while the person exports, find the file for them, then
 // import it and offer to delete the plaintext export. Falls back to the file picker if nothing is found.
 async function importApplePasswords(){
 if(importBusy)return {error:'A password import is already in progress.'};
 const since=Date.now();
 try{if(openApple)await openApple();}catch{}
 const guide=await dialogs.showMessageBox(window(),{type:'info',message:'Export from Apple Passwords',detail:'In the Passwords app, choose File → Export All Passwords and save the file (Downloads is fine). Click Continue when you have saved it, and Prism will find it for you.',buttons:['Cancel','Choose file myself','Continue'],defaultId:2,cancelId:0});
 if(guide.response===0)return;
 if(guide.response===1)return importCSV();
 const hit=await findExport(since-60000);
 if(!hit){const retry=await dialogs.showMessageBox(window(),{type:'warning',message:'No exported passwords file found',detail:'Prism looked in Downloads, Desktop and your home folder but didn’t find a passwords export from the last minute. Make sure you chose File → Export All Passwords, or pick the file yourself.',buttons:['Cancel','Choose file myself'],defaultId:1,cancelId:0});if(retry.response!==1)return;return importCSV();}
 return importCSV({file:hit.file,name:hit.name});
 }

 // 0.50: the right-click menu lists the page's saved accounts by name (never the password) for "Fill Password".
 function accountsFor(tab){if(tab?.space==='private'&&!settings.privatePasswords)return [];const wc=tab?.view?.webContents;if(!wc||wc.isDestroyed())return [];const origins=new Set();for(const f of [wc.mainFrame,...(wc.mainFrame?.framesInSubtree||[])]){try{const u=new URL(f.url);if(u.protocol==='https:')origins.add(u.origin);}catch{}}let rows;try{rows=read();}catch{return [];}return rows.filter(e=>origins.has(e.origin)).slice(0,8).map(e=>({origin:e.origin,username:e.username||''}));}
 // Password Checkup (0.70, password-health.cjs): leak results live in memory for this session only.
 const health=require('./password-health.cjs').createPasswordHealth({read,fetch:fetch||globalThis.fetch});
 return {...manager,healthSummary:()=>health.summary(),healthCheck:()=>health.check(),status,saveCurrent,offer,saveGenerated,fill,exportCSV,toCSV,importCSV,importApplePasswords,findExport,accountsFor};
}
module.exports={createPasswords,captureScript,fillScript};
