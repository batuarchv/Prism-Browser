// Profiles end to end (PRISM_TEST_FLOW=profiles-flow.cjs): profiles show only in the space editor; a space given its
// own profile opens its pages in a separate session (its own cookies), spaces on Main keep 'persist:smoke' (the
// smoke run's main profile); renaming, a new space made on a profile, and deleting a profile (its data erased, its
// spaces back on Main, their pages reopened there).
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,win,action,snapshot,toolWindows,makeTab})=>{
 const checks=[],check=name=>{checks.push(name);console.log('ok -',name);};
 const until=async(f,what)=>{for(let i=0;i<100;i++){try{if(await f())return;}catch{}await delay(100);}throw Error('Timed out: '+what);};
 const js=async code=>{const body=/^(const |let )|;/.test(code)?code:'return ('+code+')';const r=await toolWindows.get().webContents.executeJavaScript(`(()=>{try{return {v:(()=>{${body}})()};}catch(e){return {e:String(e.stack||e)};}})()`);if(r.e)throw Error(code+' → '+r.e);return r.v;};
 const key=(k,target)=>js(`document.querySelector(${JSON.stringify(target)}).dispatchEvent(new KeyboardEvent('keydown',{key:${JSON.stringify(k)},bubbles:true,cancelable:true}))`);
 const {session,webContents}=require('electron');
 const server=http.createServer((req,res)=>{res.setHeader('content-type','text/html');res.end('<title>'+req.url.slice(1)+'</title><p>'+req.url);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/';
 const pageFor=name=>webContents.getAllWebContents().find(wc=>!wc.isDestroyed()&&wc.getURL()===base+name);
 const spaceOf=id=>snapshot().settings.spaces.find(s=>s.id===id);
 async function editor(id){await win.webContents.executeJavaScript("document.getElementById('space-button').click()");
  await until(()=>toolWindows.visible()&&js("!!document.querySelector('.space-list .space-row')"),'popover');await delay(350);
  if(id)await js(`document.querySelector('.space-row[data-id=${id}] .space-edit').click()`);else await js("document.querySelector('.space-new').click()");
  if(process.env.PRISM_DEBUG&&!toolWindows.get().__dbg){toolWindows.get().__dbg=1;toolWindows.get().webContents.on('console-message',(e,l,m)=>console.log('TOOL',e.message||m));}await until(()=>js("!!document.querySelector('.space-profiles')"),'editor with profiles');await delay(150);}
 async function closeTool(){toolWindows.closeAll();await until(()=>!toolWindows.visible(),'closed');}
 const shot=async name=>{if(!process.env.PRISM_SHOTS)return;const img=await toolWindows.get().webContents.capturePage();fs.writeFileSync(process.env.PRISM_SHOTS+'/'+name+'.png',img.toPNG());};
 try{
  await delay(800);
  assert.deepEqual(snapshot().settings.profiles,[]);
  // Daily UI: nothing about profiles in the window or the spaces list.
  assert.equal(await win.webContents.executeJavaScript("!!document.querySelector('.space-profiles,.space-profile')"),false);
  await win.webContents.executeJavaScript("document.getElementById('space-button').click()");await until(()=>toolWindows.visible()&&js("!!document.querySelector('.space-list .space-row')"),'popover');
  assert.equal(await js("!!document.querySelector('.space-profiles')"),false,'the spaces list shows no profiles');await closeTool();
  check('profiles never show in the sidebar or the spaces list');
  // Personal page in the main profile, with a cookie.
  await action('space','personal');makeTab(base+'personal',true,'personal');await until(()=>pageFor('personal'),'personal page');
  const mainSes=session.fromPartition('persist:smoke');assert.equal(pageFor('personal').session,mainSes);
  await mainSes.cookies.set({url:base,name:'who',value:'personal'});
  // Work: open the editor, Main is chosen; New profile, type a name, Enter.
  await editor('work');
  assert.equal(await js("document.querySelector('.space-profile[aria-checked=true]').dataset.profile"),'');
  assert.match(await js("document.querySelector('.space-profile-note').textContent"),/share/);
  await shot('profiles-main');
  await js("document.querySelector('.space-profile-new').click()");await until(()=>js("!!document.querySelector('.space-profile-input')"),'name field');
  await js("const i=document.querySelector('.space-profile-input');i.value='Work Google'");await key('Enter','.space-profile-input');
  await until(()=>snapshot().settings.profiles.length===1&&spaceOf('work').profile,'profile made and chosen');
  const prof=snapshot().settings.profiles[0];assert.equal(prof.name,'Work Google');assert.equal(spaceOf('work').profile,prof.id);
  await until(()=>js(`document.querySelector('.space-profile[aria-checked=true]')?.dataset.profile===${JSON.stringify(prof.id)}`),'capsule checked');
  assert.match(await js("document.querySelector('.space-profile-note').textContent"),/own sign-ins/);
  assert.equal(await js("document.querySelectorAll('.space-profile-action').length"),2,'Rename and Delete profile');
  await shot('profiles-own');
  check('New profile in the space editor makes a profile and gives it to the space');
  await closeTool();
  // Work's pages open in the profile's own session: the personal cookie is not there.
  await action('space','work');makeTab(base+'work',true,'work');await until(()=>pageFor('work'),'work page');
  const workSes=pageFor('work').session;assert.notEqual(workSes,mainSes);assert.ok((workSes.storagePath||'').includes('smoke-profile-'+prof.id),workSes.storagePath);
  assert.deepEqual((await workSes.cookies.get({url:base})).map(c=>c.value),[]);
  await workSes.cookies.set({url:base,name:'who',value:'work'});
  assert.deepEqual((await mainSes.cookies.get({url:base})).map(c=>c.value),['personal']);
  check('a space on its own profile has separate cookies; Main is untouched');
  // Rename.
  await editor('work');await js("[...document.querySelectorAll('.space-profile-action')][0].click()");await until(()=>js("!!document.querySelector('.space-profile-input')"),'rename field');
  await js("const i=document.querySelector('.space-profile-input');i.value='Job'");await key('Enter','.space-profile-input');
  await until(()=>snapshot().settings.profiles[0].name==='Job','renamed');await closeTool();check('rename a profile');
  // A new space made on the same profile shares its sign-ins.
  await editor(null);
  await js(`document.querySelector('.space-profile[data-profile=${JSON.stringify(prof.id)}]').click()`);
  await js("const n=document.getElementById('space-name');n.value='Clients';n.dispatchEvent(new Event('input'))");
  await js("document.querySelector('.space-done').click()");await until(()=>!toolWindows.visible(),'created');
  const clients=snapshot().settings.spaces.find(s=>s.name==='Clients');assert.equal(clients.profile,prof.id);
  makeTab(base+'clients',true,clients.id);await until(()=>pageFor('clients'),'clients page');assert.equal(pageFor('clients').session,workSes);
  check('a new space can be made on a profile and shares its session');
  // Switching a space back to Main reopens its pages there.
  await editor(clients.id);await js("document.querySelector('.space-profile[data-profile=\"\"]').click()");
  await until(()=>!spaceOf(clients.id).profile,'back on main');await closeTool();
  await until(()=>pageFor('clients')?.session===mainSes,'clients page reopened in main');
  check('changing a space’s profile reopens its pages in the new session');
  // Delete the profile: asks in place, erases its cookies, Work goes back to Main and its page reopens there.
  await action('space','work');await editor('work');await js("document.querySelector('.space-profile-action.danger').click()");
  await until(()=>js("!!document.querySelector('.space-profile-tools.confirm .space-confirm-delete')"),'confirm');
  assert.match(await js("document.querySelector('.space-profile-tools.confirm').textContent"),/erased/);
  await shot('profiles-delete');
  await js("document.querySelector('.space-profile-tools .space-confirm-delete').click()");
  await until(()=>snapshot().settings.profiles.length===0&&!spaceOf('work').profile,'profile removed');
  await until(()=>js("document.querySelector('.space-profile[aria-checked=true]')?.dataset.profile===''"),'Main checked again');
  await closeTool();
  await until(()=>pageFor('work')?.session===mainSes,'work page reopened in main');
  assert.deepEqual((await workSes.cookies.get({url:base})).map(c=>c.value),[],'the deleted profile’s cookies are gone');
  assert.deepEqual((await mainSes.cookies.get({url:base})).map(c=>c.value),['personal']);
  check('delete a profile: its data is erased, its spaces go back to Main');
  console.log(JSON.stringify({passed:true,checks}));
 }catch(error){console.error(error);console.log(JSON.stringify({passed:false,checks,error:String(error.stack||error)}));process.exitCode=1;}
 finally{server.close();setTimeout(()=>app.exit(process.exitCode||0),200);}
};
