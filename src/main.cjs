// 0.45: a web app in the Dock (web-apps.cjs) is this same code started from its own bundle; it runs web-app.cjs only.
{const webApp=require('./web-app.cjs').fromBundle(process.execPath);if(webApp){require('./web-app.cjs').run(webApp);return;}}
const {cleanTitle,tidyOrder,splitBounds,splitPanes,AWAY,normalizeProfile,pipScript}=require('./workspace.cjs');const splitLayout=require('./split-layout.cjs');
const {createTabSelection}=require("./tab-selection.cjs");const tabSelection=createTabSelection();let tabPictures=null,extras=null;// ⌃Tab switcher and sidebar previews (tab-pictures.cjs)
const {budgetCandidates,createStateTransport}=require('./performance.cjs');
const {visit,closedTabs,cleanURL}=require('./browsing.cjs');
const {createPermissions}=require('./site-permissions.cjs');
const recentlyClosed=closedTabs();let permissions,devices,deviceChooser=null,extensionPermissions=null;
// Startup marks (0.40, wall-clock ms) read by test/perf-audit-flow.cjs: when each step of a launch first happened.
const bootMarks={main:Date.now()};const bootMark=name=>{bootMarks[name]??=Date.now();};
// 0.39.5: answers from pages are awaited for a bounded time. A busy, frozen or hung page used to keep a tab from closing,
// Prism from quitting, and the sleep sweep stuck for good (so no tab ever slept again and memory kept growing).
const within=(work,ms,fallback=null)=>Promise.race([Promise.resolve(work).catch(()=>fallback),new Promise(resolve=>{const t=setTimeout(()=>resolve(fallback),ms);t.unref?.();})]);
const pageState=wc=>within(wc&&!wc.isDestroyed()?wc.executeJavaScriptInIsolatedWorld(999,[{code:tracker}]):null,1500);
// Whether closing the page would lose something typed, in the page or a frame in it; null when the page doesn't answer.
const holdsInput=async wc=>{const state=await pageState(wc);if(!state)return null;return !!state.dirty||!!state.frames&&await require('./frame-state.cjs').framesHoldInput(wc.mainFrame).catch(()=>false);};
let find={open:false,query:'',matches:0,active:0,requestId:0};
const {autoUpdater, app, BrowserWindow, WebContentsView, webContents, nativeImage, ipcMain, session, Menu, dialog, safeStorage, nativeTheme, systemPreferences, shell, clipboard, screen, powerMonitor} = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const {normalizeAddress:addressFor, canSleep} = require('./policy.cjs');const searchEngines=require('./search-engines.cjs');
// Typed searches use the engine picked in Settings → General → Search engine (0.70).
const normalizeAddress=value=>addressFor(value,settings.searchEngine);
const {webURL,mergeBookmarks,bookmark}=require('./library.cjs');
const {renameFolder,removeFolder,folderNames}=require('./folders.cjs');
const {normalizeSettings,setting,moveBefore}=require('./settings.cjs');
const {ElectronChromeExtensions}=require('electron-chrome-extensions');
const {installChromeWebStore}=require('electron-chrome-web-store');
const {createPasswords}=require('./passwords.cjs');
const {createServices}=require('./services.cjs');
const {Blocker}=require('./blocker.cjs');let blocker;
// 0.64: Privacy Report (privacy-report.cjs) and smarter Beam (beam-context.cjs).
let privacyReport=null,beamContext=null;
// Chromium update check (0.34, chromium-check.cjs): at every launch, unless turned off in Settings → Updates. When an
// Electron release with a newer Chromium appears, a quiet note says so once for that version.
const chromiumCheck=require('./chromium-check.cjs').createChromiumCheck({changed:()=>{if(win)emit();}});
const chromiumNotedFile=path.join(app.getPath('userData'),'chromium-check.json');
function noteChromium(result){if(result?.status!=='available'||!result.nextChromium)return;const key=result.nextChromium;let noted='';try{noted=JSON.parse(fs.readFileSync(chromiumNotedFile,'utf8')).noted||'';}catch{}if(noted===key)return;
 try{fs.writeFileSync(chromiumNotedFile,JSON.stringify({noted:key}),{mode:0o600});}catch{}feedback('chromium-update',Number(key.split('.')[0]));}
const {PrivateNetwork}=require('./private-network.cjs');
const {inSpace,validSpace,fallbackSpace,addSpace,updateSpace,removeSpace,moveSpace}=require('./spaces.cjs');const profilesLib=require('./profiles.cjs');
const {favoriteTab,opensNewFavoriteTab}=require('./favorite-tabs.cjs');
const {pageMenu}=require('./page-menu.cjs');
const {createSessionStore,captureSnapshot,navigationRecord,scrollRecord,url:recoveryURL}=require('./session-recovery.cjs');
const {bookmarkFile}=require('./browser-import.cjs');const migrate=require('./browser-migrate.cjs');const googleSignin=require('./google-signin.cjs');const appleSignin=require('./apple-signin.cjs');
const {randomUUID}=require('node:crypto');
const {commitWithUndo,restoreCheckpoint}=require('./import-checkpoint.cjs');
const {defaults:defaultTheme,validateTheme}=require('./theme-tokens.cjs');
const {browserOffer,defaultBrowserStatus,requestDefaultBrowser,externalURL}=require('./default-browser.cjs');
const {createUpdater}=require('./updater.cjs');
const {translate}=require('./locales.js');require('./checkup-locales.js');require('./basics-locales.js');require('./board-locales.js');require('./extras-locales.js');require('./agent-locales.js');
const {createInstagramApp,isInstagramURL}=require('./site-apps.cjs');
let updater,localUpdater,installUpdateRequested=false,updateOverride=null;
let externalReady=false;const pendingExternal=[];
// prism:// commands for Shortcuts, Raycast and scripts (0.1 Beta, url-actions.cjs): they only open things.
let integrations=null;
function runURLAction(c){const home=space==='private'?homeSpace():space;
 if(c.action==='open'){openRoutedPage(c.url);return;}
 else if(c.action==='search'){const url=normalizeAddress(c.text);if(url)makeTab(url,true,home);}
 else if(c.action==='space'){const s=require('./url-actions.cjs').findSpace(settings.spaces.filter(x=>x.id!=='private'),c.name);if(s)action('space',s.id).catch(()=>{});}
 else if(c.action==='tab'){const t=tabs.find(x=>x.id===c.id&&x.space!=='private');if(t){if(!inSpace(t,space))action('space',t.space).then(()=>selectTab(t.id)).catch(()=>{});else selectTab(t.id);}}
 else if(c.action==='beam')commandBar?.open();
 win.show();win.focus();}
// iCloud sync, Handoff, 1Password/Bitwarden and AppleScript (0.1 Beta, integrations.cjs, apple-script.cjs).
function startIntegrations(){if(smoke&&process.env.PRISM_TEST_INTEGRATIONS!=='1')return;
 const target=()=>space==='private'?homeSpace():space,show=id=>{const t=tabs.find(x=>x.id===id);if(t&&!inSpace(t,space))action('space',t.space).then(()=>selectTab(id)).catch(()=>{});else selectTab(id);};
 integrations=require('./integrations.cjs').createIntegrations({app,userData:app.getPath('userData'),settings:()=>settings,readLibrary:()=>({bookmarks:library.bookmarks,folders:library.folders}),
  writeLibrary:next=>{library.bookmarks=next.bookmarks;library.folders=next.folders;saveLibrary();emit();},tabs:()=>tabs.filter(t=>!settings.spaces.find(s=>s.id===t.space)?.locked),extensionIds:()=>settings.extensions.map(e=>e.id),openURL:url=>makeTab(url,true,target()),emit,
  // What goes only to a linked iPhone, never to the sync folder (direct-sync.cjs). Locked spaces' tabs and history stay here.
  secure:secureFile,stores:require('./direct-stores.cjs').createDirectStores({library:()=>library,saveLibrary,readVault,writeVault:rows=>saveEncrypted(vaultFile,rows),notes:pageNotes,boards:()=>moodboard?.synced,spectrum:()=>spectrum,spaces:()=>settings.spaces,historyOff:()=>!!settings.privacyEverywhere,emit,
   readCards,writeCards:rows=>saveEncrypted(walletFile,rows),readContacts:readAddresses,writeContacts:rows=>saveEncrypted(addressFile,rows),
   readPasskeys:()=>secureFile(passkeyFile).read(),writePasskeys:rows=>saveEncrypted(passkeyFile,rows),places:{profiles:()=>settings.profiles||[],write:placesFromPhone},
   cookies:{read:id=>profileSession(id).cookies.get({}),write:async(id,list)=>{const ses=profileSession(id);for(const c of list)await ses.cookies.set(c).catch(()=>{});await ses.cookies.flushStore().catch(()=>{});}}}),
  pictures:{hasPicture:p=>!!moodboard?.synced.hasPicture(p),keepPicture:(buf,facts)=>moodboard.synced.keepPicture(buf,facts),picture:p=>moodboard?.synced.picture(p)||null},
  approve:(phone,kinds)=>{const t=k=>translate(settings.language,k),names={passwords:'your passwords',cards:'your cards and contacts',passkeys:'your passkeys',signins:'your site sign-ins'};
   return confirmOwner(t('sync {things} with “{name}”').replace('{things}',new Intl.ListFormat(settings.language||'en').format(kinds.map(k=>t(names[k])))).replace('{name}',phone.name),'phone');},
  ...(smoke&&process.env.PRISM_TEST_SYNC_ROOT?{syncRoot:process.env.PRISM_TEST_SYNC_ROOT,platform:'darwin'}:{})});
 integrations.start().catch(error=>console.warn('integrations',error?.message||error));
 if(isMac){const native=scriptAddon();
  require('./apple-script.cjs').createAppleScript({tabs:()=>tabs.filter(t=>!spaceLocked(t.space)),activeId:()=>activeId,spaces:()=>settings.spaces,open:url=>makeTab(url,true,target())?.id??null,search:text=>{const url=normalizeAddress(text);return url?makeTab(url,true,target())?.id??null:null;},select:show,close:id=>closeTab(id),showSpace:id=>action('space',id)}).attach(native);}}
// Agent access (0.1 Beta, agent-access.cjs): an MCP server so Claude Code, Codex and other apps can use Prism's tabs.
// Off until turned on in Settings → Extensions; each connection asks once; Private and locked spaces are out of reach.
let agentAccess=null;
function agentHost(){const t=k=>translate(settings.language,k);
 const usable=x=>x&&x.space!=='private'&&!spaceLocked(x.space)&&/^https?:/i.test(x.url||'');
 return {version:require('../package.json').version,tabs:()=>tabs,activeId:()=>activeId,allowed:usable,
  spaceList:()=>settings.spaces.filter(x=>x.id!=='private'&&!spaceLocked(x.id)).map(x=>({id:x.id,name:x.name})),
  spaceFor:name=>{const hit=require('./url-actions.cjs').findSpace(settings.spaces.filter(x=>x.id!=='private'&&!spaceLocked(x.id)),name);return hit?.id||null;},
  open:(url,spaceId,foreground)=>{const into=spaceId||(space==='private'||spaceLocked(space)?firstOpenSpace():space);if(into==='private')throw Error('Every space is locked. Ask the person to unlock one.');
   const tab=makeTab(url,false,into);if(foreground){if(!inSpace(tab,space))action('space',into).then(()=>selectTab(tab.id)).catch(()=>{});else selectTab(tab.id);}persist();return tab;},
  wake:async tab=>{tab.agentUntil=Date.now()+300000;if(!tab.view){if(tab.id===activeId)attach(tab);else{warming=tab;try{attach(tab);}finally{warming=null;}const front=tabs.find(x=>x.id===activeId);if(front?.view?.inExtensions)extensionApi?.selectTab(front.view.webContents);}}emit();const wc=tab.view?.webContents;if(!wc)return null;try{wc.setBackgroundThrottling(false);}catch{}return wc;},
  visible:tab=>!!win&&win.isVisible()&&!win.isMinimized()&&(tab.id===activeId||!!split?.ids.includes(tab.id)),
  select:async id=>{const tab=tabs.find(x=>x.id===id);if(!usable(tab))return;if(id===activeId)return;if(!inSpace(tab,space))await action('space',tab.space).catch(()=>{});selectTab(id);win.show();
   // The page slides in (view-slide.cjs); input sent during the slide is lost, so answer once it has landed.
   await new Promise(r=>setTimeout(r,require('./view-slide.cjs').IN_MS+320));},
  close:id=>closeTab(id),
  alwaysAllowed:name=>(settings.agentAllowed||[]).includes(name),
  approve:async({name})=>{const answer=smoke?process.env.PRISM_TEST_AGENT_ANSWER:'';if(answer)return answer;
   if(!win||win.isDestroyed())return 'deny';if(win.isMinimized())win.restore();win.show();try{app.focus({steal:true});}catch{}if(isMac)app.dock?.bounce?.('informational');
   const r=await dialog.showMessageBox(win,{type:'question',message:t('Let “{name}” use Prism?').replace('{name}',name),detail:t('It can open pages, read them, and click and type in your tabs, including sites you’re signed in to. Private, locked spaces and saved passwords stay out of reach.'),
    buttons:[t('Allow'),t('Don’t Allow')],defaultId:0,cancelId:1,noLink:true,checkboxLabel:t('Always allow {name}').replace('{name}',name)});
   if(r.response!==0)return 'deny';if(r.checkboxChecked){settings.agentAllowed=[...new Set([...(settings.agentAllowed||[]),name])].slice(-20);saveSettings();emit();return 'always';}return 'once';},
  notify:({kind,name})=>{if(kind!=='connected'||smoke)return;try{const {Notification}=require('electron');if(Notification.isSupported())new Notification({title:t('{name} is using Prism').replace('{name}',name),body:t('It can open, read and use your tabs. Turn it off in Settings → Extensions.'),silent:true}).show();}catch{}},
  log:line=>{if(smoke)console.log(line);}};}
async function applyAgentAccess(){
 if(!settings.agentAccess){if(agentAccess){await agentAccess.stop();agentAccess=null;emit();}return;}
 if(agentAccess)return;agentAccess=require('./agent-access.cjs').createAgentAccess({host:agentHost(),keyFile:path.join(app.getPath('userData'),'agent-access.json'),port:settings.agentPort});
 agentAccess.onChange(()=>{if(win&&!win.isDestroyed())emit();});await agentAccess.start();emit();}
function receiveExternal(value){const urlAction=require('./url-actions.cjs').parse(value);if(urlAction){if(!externalReady){if(pendingExternal.length<20)pendingExternal.push(value);return;}runURLAction(urlAction);return;}const assistant=require('./assistant-links.cjs').assistantAction(value);if(assistant){if(!externalReady){if(pendingExternal.length<20)pendingExternal.push(value);return;}if(assistant==='downloads')win.webContents.send('open-panel','quick-downloads');else if(assistant==='chatgpt')makeTab('https://chatgpt.com/',true,homeSpace());else makeTab('',true,homeSpace());win.show();win.focus();return;}const url=externalURL(value);if(!url)return;if(!externalReady){if(pendingExternal.length<20)pendingExternal.push(url);return;}openRoutedPage(url);}
// Links from other apps (and prism://open) open in the space whose routes match the site (0.71, Space Routing), else
// in Personal as before (or the first space when Personal is gone). A locked space asks for Touch ID first; if that is
// refused, the link opens in the space on screen (or the first unlocked one) instead of being lost.
// The same goes for pages opened inside Prism: an address typed or a link clicked for a site that belongs to another space
// opens there. Private keeps everything it opens. If Touch ID is refused, the page opens where you are.
const homeOf=(url,from=space)=>{if(from==='private')return null;const to=require('./spaces.cjs').routeSpace(settings.spaces,url);return to&&to!==from?to:null;};
async function openInHome(url,to){const from=space;try{if(space!==to)await action('space',to);}catch{makeTab(url,true,from);persist();return;}makeTab(url,true,to);persist();
 feedback('note',{message:menuLabel('Opened in {space}').replace('{space}',menuLabel(settings.spaces.find(s=>s.id===to)?.name||''))});}
function openPage(url,from=space){const to=homeOf(url,from);if(to){openInHome(url,to).catch(()=>{});return;}makeTab(url,true,from);persist();}
// "Always Open figma.com in": the rows for a page's menu. Choosing a space moves the site there from now on.
function homeMenu(url){let host='';try{host=/^https?:/i.test(url||'')?require('./spaces.cjs').routeHost(url):'';}catch{}if(!host||space==='private'||settings.spaces.length<2&&!homeOf(url,''))return [];
 const now=require('./spaces.cjs').routeSpace(settings.spaces,url),set=id=>()=>action('site-home',{url,space:id});
 return [{label:menuLabel('Always Open {site} In').replace('{site}',host),raw:true,submenu:[{label:'Any Space',type:'radio',checked:!now,click:set(null)},{type:'separator'},...settings.spaces.map(s=>({label:s.name,type:'radio',checked:now===s.id,click:set(s.id)}))]}];}
async function openRoutedPage(url){const routed=require('./spaces.cjs').routeSpace(settings.spaces,url),fallback=validSpace(settings.spaces,'personal')?'personal':homeSpace();let target=routed||fallback;
 if(settings.linksInLens&&peek){if(spaceLocked(target)&&!await unlockSpace(target))target=firstOpenSpace();peek.openWindow(url,target);return;}
 if(target!==space){try{await action('space',target);}catch{target=space==='private'?firstOpenSpace():space;}}
 makeTab(url,true,target);if(win.isMinimized())win.restore();win.show();win.focus();}
// Locked spaces (0.71): a space with locked:true shows its tabs only after Touch ID (or the Mac's password). It stays
// open until the Mac sleeps or locks its screen, Prism quits, or Prism has been in the background for ten minutes; the
// locked space on screen then gives way to the first unlocked one.
const unlockedSpaces=new Set();let relockTimer=null;
const spaceLocked=id=>id!=='private'&&!!settings.spaces.find(s=>s.id===id)?.locked&&!unlockedSpaces.has(id);
const firstOpenSpace=()=>settings.spaces.find(s=>!spaceLocked(s.id))?.id||'private';
async function unlockSpace(id){if(!spaceLocked(id))return true;const s=settings.spaces.find(x=>x.id===id);
 const ok=await confirmOwner(translate(settings.language,'open the “{space}” space').replace('{space}',translate(settings.language,s.name)),'space');if(ok)unlockedSpaces.add(id);return ok;}
function relockSpaces(){if(!unlockedSpaces.size)return;unlockedSpaces.clear();if(spaceLocked(space)){toolWindows?.closeAll();peek?.closeAll();action('space',firstOpenSpace()).catch(()=>{});}emit();}
app.on('browser-window-blur',()=>{clearTimeout(relockTimer);relockTimer=setTimeout(()=>{if(!BrowserWindow.getFocusedWindow())relockSpaces();},10*60*1000);relockTimer.unref?.();});
app.on('browser-window-focus',()=>clearTimeout(relockTimer));
app.whenReady().then(()=>{for(const event of ['lock-screen','suspend'])powerMonitor.on(event,relockSpaces);});
app.on('open-url',(event,url)=>{event.preventDefault();receiveExternal(url);});
// Handoff from an iPhone, iPad or another Mac (0.1 Beta, handoff.cjs): only web pages are taken.
app.on('continue-activity',(event,type,_info,details)=>{const url=integrations?.receiveActivity(type,details);if(url){event.preventDefault();receiveExternal(url);}});
const smoke = process.argv.includes('--smoke-test');
// Windows and Linux (Windows build, 0.50): no Liquid Glass, vibrancy, Touch ID or Dock there, so every surface is solid and the
// window draws its own caption buttons (titleBarOverlay) at the top right.
const isMac=process.platform==='darwin';
const restartTest=smoke&&/^[a-f0-9-]{36}$/.test(process.env.PRISM_TEST_RESTART_ID||'');
app.setName('Prism');
// A standard Chrome user agent: sign-in pages (Apple, Google) treat an "Electron/…" token as an unsupported browser.
// Electron's own user agent is kept for Google's sign-in pages only (src/google-identity.cjs, 0.61).
const electronUserAgent=app.userAgentFallback;const googleIdentity=require('./google-identity.cjs').createGoogleIdentity({electronUA:electronUserAgent});
app.userAgentFallback=require('./user-agent.cjs').siteUserAgent(app.userAgentFallback);
if(smoke&&process.env.PRISM_TEST_COMPATIBILITY==='1')app.commandLine.appendSwitch('use-fake-device-for-media-stream');
app.setPath('userData', path.join(smoke ? app.getPath('temp') : app.getPath('appData'), smoke ? (restartTest?'prism-restart-'+process.env.PRISM_TEST_RESTART_ID:'prism-smoke-' + process.pid) : 'Prism Prototype'));
const settingsFile=path.join(app.getPath('userData'),'settings.json');
let rawSettings={};try{rawSettings=JSON.parse(fs.readFileSync(settingsFile,'utf8'));}catch{}
if(smoke&&process.env.PRISM_TEST_HARDWARE_OFF==='1')rawSettings.hardwareAcceleration=false;
const settings=normalizeSettings(rawSettings);
// Lean memory used to cap the HTTP disk cache at 128 MB, which made every sleeping tab reload from the network; the
// cache is on disk, not in memory, so it now keeps up to 1 GB (0.33.2).
// 0.60: Electron exposes FedCM (navigator.credentials.get({identity})) but can't complete it, so Google's "Sign in with
// Google" One Tap chose FedCM and silently failed. With the broken API turned off, sites fall back to Google's own One
// Tap prompt, the same card Chrome shows, when the person is signed in to Google in Prism.
app.commandLine.appendSwitch('disable-blink-features','FedCm');
// 0.64: tabs on the same site share one renderer process, and so do Prism's own pages (sidebar, Settings, Beam, Lens),
// which are all one file:// site. Sites stay isolated from each other; only same-site pages are grouped, as Chrome does
// once it reaches its process limit. Four tabs on one site went from four processes (~375 MB) to one (~105 MB), and
// the sidebar, Settings and Beam from ~360 MB to ~160 MB. PRISM_NO_PROCESS_SHARING=1 turns it off for comparisons.
if(process.env.PRISM_NO_PROCESS_SHARING!=='1')app.commandLine.appendSwitch('process-per-site');
if(settings.leanMemory)app.commandLine.appendSwitch('disk-cache-size',String(1024*1024*1024));if(smoke&&process.env.PRISM_TEST_WELCOME!=='1')settings.onboardingComplete=true;const launchHardwareAcceleration=settings.hardwareAcceleration,launchLeanMemory=settings.leanMemory;
const themeFile=path.join(app.getPath('userData'),'design-theme.json');let designTheme=structuredClone(defaultTheme);try{designTheme=validateTheme(JSON.parse(fs.readFileSync(themeFile,'utf8')));}catch{}
const customThemeFile=path.join(app.getPath('userData'),'custom-design-theme.json');let customTheme=structuredClone(designTheme);try{customTheme=validateTheme(JSON.parse(fs.readFileSync(customThemeFile,'utf8')));}catch{}
function saveDesign(value,preset=false){designTheme=validateTheme(value);if(!preset){customTheme=structuredClone(designTheme);}if(!smoke){fs.mkdirSync(path.dirname(customThemeFile),{recursive:true});fs.writeFileSync(customThemeFile+'.tmp',JSON.stringify(customTheme),{mode:0o600});fs.renameSync(customThemeFile+'.tmp',customThemeFile);}if(!smoke){fs.mkdirSync(path.dirname(themeFile),{recursive:true});fs.writeFileSync(themeFile+'.tmp',JSON.stringify(designTheme,null,2),{mode:0o600});fs.renameSync(themeFile+'.tmp',themeFile);}emit();}
if(!launchHardwareAcceleration)app.disableHardwareAcceleration();
const singleInstance=smoke||app.requestSingleInstanceLock();if(!singleInstance)app.quit();
// 0.1 Beta: crash reports + Help → Report a Problem (beta-report.cjs). Local only; nothing is sent unless the person chooses to.
const betaReport=require('./beta-report.cjs').createBetaReport({app,dir:path.join(app.getPath('userData'),'reports'),pkg:require('../package.json')});if(singleInstance&&(!smoke||process.env.PRISM_TEST_BETA_REPORT==='1'))betaReport.start();
function saveSettings(){if(smoke)return;fs.mkdirSync(path.dirname(settingsFile),{recursive:true});fs.writeFileSync(settingsFile+'.tmp',JSON.stringify(settings),{mode:0o600});fs.renameSync(settingsFile+'.tmp',settingsFile);}
let extensionApi,extensionApis,sidePanels,passwords,ai,autofill,wallet,pageAssistant;
// 0.70: web panels (web-panels.cjs), screenshots and page notes (page-tools.cjs), changeable shortcuts (shortcut-keys.js).
let messageWindow=null,findWindow=null,webPanels=null,pageNotesStore=null,noteOpen='',shortcutRecording=false;const pageTools=require('./page-tools.cjs'),shortcutKeys=require('./shortcut-keys.js');require('./tools-locales.js');require('./discover-locales.js');require('./handbook-locales.js');require('./polish-locales.js');require('./split-locales.js');
const pageNotes=()=>pageNotesStore||(pageNotesStore=pageTools.createPageNotes({file:path.join(app.getPath('userData'),'page-notes.json'),persist:!smoke}));
let translator,groupNaming=0,tidyGroups=null,userMemory=null,cleanup=null,cleanupCheck=null;// Translate this page and smart group names (0.70)
let space=settings.spaces.find(s=>!s.locked)?.id||fallbackSpace(settings.spaces),privateSession,privateNetwork,privateServices,normalNetwork;
// The bypass helper ships inside Prism (0.39), built from Zapret's tpws source (vendor/zapret-tpws, MIT).
const tpwsHelper=!isMac?'':app.isPackaged?path.join(process.resourcesPath,'tpws'):path.join(__dirname,'native','tpws');
const siteBypass=require('./site-bypass.cjs').siteBypass({settings,network:()=>normalNetwork});
// Private sites that stay signed in (0.63, private-keep.cjs): their Private tabs use keptSession(), which lasts.
const privateKeep=require('./private-keep.cjs').privateKeep({settings,saveSettings:()=>saveSettings(),changed:(site,on,domains)=>keptChanged(site,on,domains).catch(()=>{})});
let keptPrivate=null,keptProxy='',keptProxying=Promise.resolve();const keptOrigins=new Set();
// Encrypted DNS is app-wide: on while Private's bypass, the normal-space bypass or privacy everywhere needs it.
const dnsWants={private:false,normal:false};
function syncDns(){try{app.configureHostResolver(dnsWants.private||dnsWants.normal||settings.privacyEverywhere?{secureDnsMode:'secure',secureDnsServers:['https://cloudflare-dns.com/dns-query','https://dns.google/dns-query']}:{secureDnsMode:'automatic',secureDnsServers:[]});}catch{}}
// Normal spaces follow Settings → Private network: off, every site, or only the chosen sites and their companions.
let bypassQueue=Promise.resolve();
function applyBypass(){bypassQueue=bypassQueue.then(async()=>{const n=normalNetwork;if(!n)return;const want=settings.bypassNormal,profile=settings.bypassProfile||'standard',s=n.state;
 if(want==='off'){if(s.status!=='idle'&&s.status!=='direct'){await n.setMode('direct');siteBypass.forget();}return;}
 if(s.status==='active'&&s.profile===profile)return n.reroute();await n.setMode('zapret',profile);}).catch(()=>{}).finally(emit);return bypassQueue;}
const homeSpace=()=>fallbackSpace(settings.spaces);
const selectedInSpace={};
let webPrivacy=null;let toolWindows,inspector,passkeys,siteControls,surfaces,peek,commandBar,media,pip,reader,webApps;
let designTools=null;// 0.70 color picker, fonts, images, mockup overlay, device preview (design-tools.cjs)
// 0.70 creative tools: boards (moodboard.cjs), the reference archive (references.cjs), on-device picture labels
// (vision.cjs) and sharing a board on the person's own GitHub Pages (github-share.cjs).
let moodboard=null,references=null,vision=null,githubShare=null;
// Spectrum (0.32, spectrum.cjs): today's sites as a band of light in the sidebar; kept on this Mac, never for Private.
const spectrumFile=path.join(app.getPath('userData'),'spectrum.json');
const {hostOf}=require('./spectrum.cjs');const spectrum=require('./spectrum.cjs').createSpectrum({now:()=>Date.now(),load:()=>{if(smoke)return null;try{return JSON.parse(fs.readFileSync(spectrumFile,'utf8'));}catch{return null;}},spaceName:id=>settings?.spaces?.find?.(s=>s.id===id)?.name||id,save:data=>{if(smoke)return;try{fs.mkdirSync(path.dirname(spectrumFile),{recursive:true});fs.writeFileSync(spectrumFile+'.tmp',JSON.stringify(data),{mode:0o600});fs.renameSync(spectrumFile+'.tmp',spectrumFile);}catch{}},making:(host,tabSpace)=>!!focusMode?.making(host,{spaceMaking:!!settings?.spaces?.find?.(s=>s.id===tabSpace)?.making})});
// Focus (0.70, focus.cjs): a timed stretch for making things; Spectrum keeps making and browsing apart. Only the
// running session is kept, in focus.json. A distraction during focus gets one quiet note per session, never more.
const focusFile=path.join(app.getPath('userData'),'focus.json');let focusNudged=0;
const focusMode=require('./focus.cjs').createFocus({now:()=>Date.now(),load:()=>{if(smoke)return null;try{return JSON.parse(fs.readFileSync(focusFile,'utf8'));}catch{return null;}},save:data=>{if(smoke)return;try{if(!data){fs.rmSync(focusFile,{force:true});return;}fs.mkdirSync(path.dirname(focusFile),{recursive:true});fs.writeFileSync(focusFile,JSON.stringify(data),{mode:0o600});}catch{}},
 onChange:()=>{spectrum.recheck();if(win&&!win.isDestroyed())emit();},onEnd:({minutes})=>{focusNudged=0;feedback('focus-done',Math.max(1,minutes));}});
{const presence=spectrum.presence;spectrum.presence=(url,tabSpace,title)=>{presence(url,tabSpace,title);const host=hostOf(url),s=focusMode.snapshot();if(s&&host&&focusNudged!==s.from&&focusMode.distraction(host)){focusNudged=s.from;feedback('focus-drift',Math.max(1,Math.ceil(s.left/60000)));}};}
function focusAction(name,value){if(space==='private'&&name==='focus-start')return null;
 if(name==='focus-start'){const t=tabs.find(x=>x.id===activeId);focusNudged=0;const s=focusMode.start(value?.minutes??value,{host:t&&t.space!=='private'?hostOf(t.url):'',space:t?.space||space});feedback('focus-started',Math.round(s.length/60000));return s;}
 if(name==='focus-extend')return focusMode.extend(Number(value)||10);
 if(name==='focus-stop'){const r=focusMode.stop();if(r)feedback('focus-done',Math.max(1,r.minutes));return r;}
 if(name==='focus-toggle')return focusMode.active()?focusAction('focus-stop'):focusAction('focus-start',value);
 return focusMode.snapshot();}
// Tempo and key (0.70, listen.cjs + tempo.js): the tab that is playing is heard for 12 seconds through tab audio capture,
// and the sidebar shows its BPM and key. The last answers are kept for this run only (per tab and track), never saved.
let listener=null,tempoState=null;const tempoKnown=new Map();
function tempoTab(id){const pick=x=>x&&x.view&&!x.view.webContents.isDestroyed()&&x.space!=='private';const byId=tabs.find(x=>x.id===Number(id));if(pick(byId))return byId;
 const front=tabs.find(x=>x.id===activeId);if(pick(front)&&(front.audible||front.view.webContents.isCurrentlyAudible()))return front;const playing=tabs.find(x=>x.id===media?.tabId());if(pick(playing))return playing;return tabs.find(x=>pick(x)&&x.view.webContents.isCurrentlyAudible())||null;}
const trackOf=t=>{const m=media?.snapshot?.();return String((m&&m.tabId===t.id&&m.title)||t.customTitle||t.title||'').slice(0,200);};
async function findTempo(value){const t=tempoTab(value?.tabId);if(!t){tempoState={phase:'none',at:Date.now()};emit();return tempoState;}if(listener?.busy())return tempoState;
 const title=trackOf(t),host=hostOf(t.url),seconds=require('./listen.cjs').SECONDS;tempoState={phase:'listening',tabId:t.id,title,host,url:t.url,startedAt:Date.now(),seconds};emit();
 if(!listener)listener=require('./listen.cjs').createListener({BrowserWindow,session,file:path.join(__dirname,'listen.html'),smoke});
 const result=await listener.listen(t.view.webContents,{seconds});
 tempoState=result.error?{phase:'failed',reason:result.error,tabId:t.id,title,host,url:t.url,at:Date.now()}:{phase:'done',tabId:t.id,title,host,url:t.url,at:Date.now(),tempo:result.tempo,key:result.key};
 if(!result.error){tempoKnown.set(t.id+'\n'+title,{tempo:result.tempo,key:result.key});if(tempoKnown.size>40)tempoKnown.delete(tempoKnown.keys().next().value);}emit();return tempoState;}
function tempoSnapshot(){const m=media?.snapshot?.();const known=m?tempoKnown.get(m.tabId+'\n'+String(m.title||'').slice(0,200)):null;return {...(tempoState?{state:tempoState}:{}),...(known?{track:known}:{})};}
// Spectrum's chapter titles (0.33) come from Apple Intelligence on this Mac, asked for only when the day card is opened
// (0.33.1) and the chapters changed, at most every five minutes, and never for Private. Without it, chapters are named from what their sites are for.
let spectrumAsking=null,spectrumAskedAt=0,spectrumAskedKey='';
function spectrumInsights(view){
 if(power.saving||spectrumAsking||!ai||!view.chapters.length||view.insightsFresh||view.insightsKey===spectrumAskedKey&&Date.now()-spectrumAskedAt<30*60000||Date.now()-spectrumAskedAt<5*60000)return;
 const chapters=spectrum.chapters(view.space),offset=Math.max(0,chapters.length-24),key=view.insightsKey;spectrumAskedAt=Date.now();spectrumAskedKey=key;
 const language={en:'English',tr:'Turkish',es:'Spanish',pt:'Portuguese',fr:'French',uk:'Ukrainian'}[settings.language]||'English';
 spectrumAsking=ai.describeDay({language,chapters:chapters.slice(offset).map(c=>({minutes:Math.max(1,Math.round(c.active/60000)),sites:c.sites.slice(0,5).map(s=>s.host),titles:c.titles.slice(0,6).map(x=>x.slice(0,80))}))})
  .then(result=>{if(settings.spectrumInsights===false)return;spectrum.setInsights(key,{titles:[...Array(offset).fill(''),...result.titles],summary:result.summary},view.space);emit();}).catch(()=>{}).finally(()=>{spectrumAsking=null;});
}
function spectrumAction(name,value){
 if(space==='private')return null;
 if(name==='spectrum-view'){if(value?.insights)usedFeature('spectrum');const on=settings.spectrumInsights!==false;const view=spectrum.view({usual:on,space:value?.all?'':quiet(space),openHosts:tabs.filter(t=>inSpace(t,space)).map(t=>hostOf(t.url))});if(on&&value?.insights)spectrumInsights(view);return view;}
 if(name==='spectrum-open'&&typeof value?.url==='string'&&/^https:\/\/[a-z0-9.-]+\/$/i.test(value.url)){makeTab(value.url,true,space);persist();return;}
 const time=Number(value?.time);if(!Number.isFinite(time))return null;const moment=spectrum.at(time,value?.all?'':space);
 if(name==='spectrum-at')return moment;
 if(name==='spectrum-restore'&&moment){const open=new Set(tabs.filter(t=>inSpace(t,space)).map(t=>t.url));let count=0;for(const item of moment.tabs)if(!open.has(item.url)){const t=makeTab(item.url,false,space);t.title=item.title||t.title;open.add(item.url);count++;}persist();emit();return {message:count?(count===1?'1 tab is back, asleep until you open it.':count+' tabs are back, asleep until you open them.'):'Those tabs are already open.'};}
 return null;
}const passkeyFile=path.join(app.getPath('userData'),'passkeys.enc');
// Encrypted files (passwords, cards, passkeys, import undo) use safeStorage's async API through secure-file.cjs (0.42):
// decrypted once after launch, read from memory, saved in order in the background and flushed before quit.
const {createSecureFile}=require('./secure-file.cjs'),secureFiles=new Map();
function secureFile(file,fallback){if(!secureFiles.has(file))secureFiles.set(file,createSecureFile({file,safeStorage,fallback,onError:error=>console.error('Prism could not save '+path.basename(file)+': '+error.message)}));return secureFiles.get(file);}
function readPasskeys(){const store=secureFile(passkeyFile);return store.loaded()?store.read():[];}let split=null;let tidyUndo=null;
const profileFile=path.join(app.getPath('userData'),'profile.json');let profileExists=!smoke&&fs.existsSync(profileFile);let profile={name:'',email:'',theme:'Glacier',createdAt:null};if(!smoke)try{profile=normalizeProfile(JSON.parse(fs.readFileSync(profileFile,'utf8')));}catch{}
const accounts=require('./accounts.cjs').createAccounts({file:path.join(app.getPath('userData'),'account-session.enc'),safeStorage});
let gmailTimer,gmailGeneration=0,gmailPanel=null;const gmailInbox=new WeakMap();let glanceTimer,glancePanel=null;const glanceData=new WeakMap();let memoryManager;let services,resizeWidth=null,resizeRun=0,resizeCover=false,closingApproved=false,closingWindow=false,restartRequested=false;
let library={bookmarks:[],folders:[],history:[],theme:'light',importReport:null}, overlay=false, importing=false;
let htmlFullscreen=null;
function exitPageFullscreen(){const wc=htmlFullscreen;htmlFullscreen=null;if(wc&&!wc.isDestroyed())wc.executeJavaScript('document.fullscreenElement ? document.exitFullscreen() : undefined').catch(()=>{});layout();}
function allowFullscreen(wc){return !!wc&&!wc.isDestroyed()&&!overlay&&tabs.some(t=>t.id===activeId&&t.view?.webContents===wc)&&/^https?:/.test(wc.getURL());}
let win, tabs = [], activeId = null, nextId = 1, timer,restoringSession=true, glass = 'Frosted glass', quitting = false, instagramApp;
// Browser basics (0.1 Beta, essentials.cjs): pop-ups, sound that waits for a click, closing the window without quitting,
// certificate errors, pages on this Mac, bookmark export and View Page Source. It reaches the rest of this file through
// the functions below, so it can be read and tested on its own.
const essentials=require('./essentials.cjs').createEssentials({app,BrowserWindow,dialog,shell,screen,net:require('electron').net,nativeTheme,settings,isMac,smoke,win:()=>win,tabs:()=>tabs,activeId:()=>activeId,space:()=>space,permissions:()=>permissions,peek:()=>peek,library:()=>library,ready:()=>externalReady,
 emit:()=>emit(),emitLazy:()=>emitLazy(),persist:()=>persist(),feedback:(kind,detail)=>feedback(kind,detail),menuLabel:text=>menuLabel(text),makeTab:(url,activate,tabSpace)=>makeTab(url,activate,tabSpace),selectTab:id=>selectTab(id),attach:t=>attach(t),dispose:t=>dispose(t),captureScroll:t=>captureScroll(t),holdsInput:wc=>holdsInput(wc),
 allowedTabURL:url=>allowedTabURL(url),openExternalLink:(wc,url,isPrivate)=>openExternalLink(wc,url,isPrivate),designColors:()=>designTheme?.[nativeTheme.shouldUseDarkColors?'dark':'light'],undoAt:()=>undoable?.at||0,leaving:()=>restartRequested||installUpdateRequested,welcome:()=>(welcomeFlow?.state()?.stage||'none')!=='none',
 closeOverlays:()=>{toolWindows?.closeAll();peek?.close();commandBar?.hide();},flush:()=>sessionStore.flush(),busy:()=>!!(services?.hasActiveDownloads()||privateServices?.hasActiveDownloads())});
app.prismBasics=essentials;
const storeFile = path.join(app.getPath('userData'), 'tabs.json');
const sessionStore=createSessionStore({file:storeFile,enabled:!smoke||restartTest||process.env.PRISM_TEST_RECOVERY==='1',onError:()=>{console.warn('Prism could not save the session; the previous snapshot is retained.');emit();}});
const libraryFile=path.join(app.getPath('userData'),'library.json');
const vaultFile=path.join(app.getPath('userData'),'passwords.enc');
const walletFile=path.join(app.getPath('userData'),'cards.enc');
function readCards(){return secureFile(walletFile).read();}
// 0.56: contact cards for AutoFill → Contact, encrypted like the cards.
const addressFile=path.join(app.getPath('userData'),'addresses.enc');
function readAddresses(){return secureFile(addressFile).read();}
// A page that has just become a favorite (dragged onto Favorites, Add to Favorites, moved up from Pinned) gets its
// preview card now instead of at its next visit (0.39.3).
function queueMissingPreview(){try{const t=tabs.find(x=>x.id===activeId);if(t?.url&&!services?.images()?.[t.url]?.thumbnail)queueFavoriteThumbnail(t);}catch{}}
// Favorites and pinned bookmarks without a stored icon (also ones saved by an older Prism, or never opened) get it fetched.
function warmFavoriteIcons(){return services?services.warmIcons(library.bookmarks.map(b=>b.url)).catch(()=>{}):Promise.resolve();}
let libraryTimer=null;function saveLibrary(){queueMissingPreview();integrations?.changed();if(smoke||libraryTimer)return;libraryTimer=setTimeout(()=>{flushLibrary();warmFavoriteIcons();},1500);}
function flushLibrary(){if(!libraryTimer)return;clearTimeout(libraryTimer);libraryTimer=null;
 // A save that fails (a full disk) is tried again in a moment instead of being forgotten or ending Prism.
 try{fs.mkdirSync(path.dirname(libraryFile),{recursive:true});fs.writeFileSync(libraryFile+'.tmp',JSON.stringify(library),{mode:0o600});fs.renameSync(libraryFile+'.tmp',libraryFile);}catch(error){console.error('library',error?.message||error);if(!quitting)libraryTimer=setTimeout(flushLibrary,15000);}}
function saveEncrypted(file,data){return secureFile(file).write(data);}
async function savedTo(file,result){await secureFile(file).flush();return result;}
function readVault(){return secureFile(vaultFile).read();}
function importStore(kind){
 const file=path.join(app.getPath('userData'),'import-'+kind+'-undo.enc');
 // 0.56: 'wallet' is cards and contacts together, one undo for both.
 if(kind==='wallet')return {read:()=>({cards:readCards(),addresses:readAddresses()}),write:async value=>{await Promise.all([saveEncrypted(walletFile,value.cards),saveEncrypted(addressFile,value.addresses)]);},saveCheckpoint:value=>secureFile(file,()=>null).write(value),load:async()=>{const store=secureFile(file,()=>null);await store.load();return store.read();}};
 return {read:()=>kind==='passwords'?readVault():structuredClone(library),write:async value=>{if(kind==='passwords')await saveEncrypted(vaultFile,value);else{library=value;saveLibrary();}},saveCheckpoint:value=>secureFile(file,()=>null).write(value),load:async()=>{const store=secureFile(file,()=>null);await store.load();return store.read();}};
}
async function undoImported(kind){const store=importStore(kind),checkpoint=await store.load();if(!checkpoint)return {error:'There is no import to undo.'};const choice=await dialog.showMessageBox(win,{message:'Undo the last '+(kind==='wallet'?'card and contact':kind)+' import?',detail:'Undo is available only if the imported data has not changed since then.',buttons:['Cancel','Undo import'],defaultId:0,cancelId:0});if(choice.response!==1)return;await restoreCheckpoint({...store,checkpoint});emit();return {message:'Import undone.'};}
const browserPartition = smoke ? 'persist:smoke' : 'persist:prism';
// Force click on a link opens it in Lens (0.47). glass.node arms only while Chromium reports a link under the pointer.
let hoverLink={url:''};
function nativeGlass(){try{return require('./native/glass.node');}catch{return null;}}
// Ticks (0.71, glass.mm haptic): at most one every 40 ms. A glass.node built before it simply stays quiet.
let tickedAt=0;function haptic(){if(settings.haptics===false||Date.now()-tickedAt<40)return false;tickedAt=Date.now();try{nativeGlass()?.haptic?.();}catch{}return true;}
function armForceClick(){nativeGlass()?.armForceClick?.(!!(hoverLink.url&&settings.forceClickLens!==false&&settings.trackpadGestures!==false));}
function forceClickLens(){const link=hoverLink;if(!link.url||settings.forceClickLens===false)return;peek?.open(link.url,link.space);}
// Each space suggests the pages opened in it (0.47); history from before 0.47 shows in every space.
const spaceHistory=()=>library.history.filter(h=>require('./browsing.cjs').inSpace(h,space));
const shellURL = require('node:url').pathToFileURL(path.join(__dirname, 'index.html')).href;
const {framesHoldState}=require('./frame-state.cjs');
// Unsaved input (0.39): only text someone typed that is still on the page counts, in a text area, a rich editor or a long
// single-line field. Search boxes, sign-in fields, short fields, sent chat messages and submitted forms do not, so
// closing a tab after searching or chatting no longer asks to discard input.
const tracker = `(() => { if (!globalThis.__prismTracking) { globalThis.__prismTracking = true; const typed = globalThis.__prismTyped = new Set();
 const skip = el => { if (el.matches?.('input')) { const t = (el.type||'text').toLowerCase(); if (!['text',''].includes(t)) return true; if (el.closest('[role=search],form[action*=search i]') || /search|query|^q$/i.test(el.name||el.id||'') || ['combobox','searchbox'].includes(el.getAttribute('role')) || /^(username|email|one-time-code|off)$/i.test(el.autocomplete||'')) return true; } return false; };
 addEventListener('input', e => { const el = e.composedPath?.()[0] || e.target; const field = el?.isContentEditable ? (el.closest('[contenteditable]:not([contenteditable=false])')||el) : el; if (field && (field.isContentEditable || field.matches?.('textarea,input')) && !skip(field) && typed.size < 50) typed.add(field); }, true);
 addEventListener('submit', e => { for (const el of [...typed]) if (e.target.contains?.(el)) typed.delete(el); }, true); }
 const kept = el => { if (!el.isConnected || !el.getClientRects().length) return false; if (el.isContentEditable) return (el.innerText||'').trim().length > 0; const v = (el.value||'').trim(); if (!v || v === (el.defaultValue||'').trim()) return false; return el.matches('textarea') || v.length >= 40; };
 return {frames:document.querySelectorAll('iframe,frame').length>0, dirty: [...globalThis.__prismTyped].some(kept), pip:!!document.pictureInPictureElement, media: [...document.querySelectorAll('audio,video')].some(m => !m.paused && !m.ended)}; })()`;
function accent(){const colors={sage:'#65826e',blue:'#507fad',violet:'#9275b5',rose:'#ad737c',graphite:'#747c86'};return colors[settings.tint]||'#'+systemPreferences.getAccentColor().slice(0,6);}
// Settings, site controls, Spaces and the other surfaces over the page sit in their own borderless child panel with
// native Liquid Glass behind them (0.43): Chromium draws every web view of a window into one layer, so glass inside the
// main window could only cover them. The surface turns translucent only once the glass is there (panelGlass).
let panelGlass=false;
// Liquid Glass (0.49, Settings → Appearance): one slider from Clear to Tinted for every glass surface, the window and
// its sidebar, the popover panels and Lens. glass.node turns it into the glass style and tint (see glass.mm) and the
// pages follow --glass-tint. Moving the slider re-tints every open surface at once; hosts leave the set when closed.
const glassHosts=new Map();
// One corner for the window, every floating panel and the page inside: the system's own (corners.cjs, corners.css).
const {corners,followSystem}=require('./corners.cjs');followSystem(app);
// While the tab switcher is up it hears every key press in Prism, wherever the keyboard is (letting go of ⌃ picks the tab).
app.on('web-contents-created',(_event,wc)=>{wc.on('before-input-event',(event,input)=>{if(tabPictures?.key(input))event.preventDefault();});wc.on('before-mouse-event',(_mouse,mouse)=>{if(tabPictures?.isOpen())tabPictures.mouse(mouse);});});
function surfaceGlass(host,radius,again=()=>surfaceGlass(host,radius),amount=settings.liquidGlass){if(!host||host.isDestroyed?.())return 'none';if(!glassHosts.has(host)){glassHosts.set(host,again);host.once?.('closed',()=>glassHosts.delete(host));}
 if(!isMac)return 'none';const solid=accessibility().reduceTransparency||settings.material==='solid';
 try{const result=require('./native/glass.node').configure(host.getNativeWindowHandle(),solid?'solid':'regular',accent(),radius,amount);return solid?'none':result;}catch{return 'none';}}
// Beam's glass (0.70.2, Spotlight-like): a capsule of light glass. It follows the Liquid Glass slider only up to a
// little tint: higher amounts mix in the window colour, which in dark mode made Beam a near-black box on batu's Mac.
// The window's content is rounded to the capsule (glass.mm clip) so the glass's shadow does not show as a square at the
// corners; a glass.node built before 0.70.2 has no clip and Beam works as before.
const beamAmount=()=>Math.min(Number.isFinite(settings.liquidGlass)?settings.liquidGlass:.5,.28);
function beamGlass(host,radius){const amount=beamAmount;
 const again=()=>surfaceGlass(host,radius,again,amount());const result=surfaceGlass(host,radius,again,amount());if(host&&!host.isDestroyed?.())glassHosts.set(host,again);
 if(isMac&&host&&!host.isDestroyed?.())try{require('./native/glass.node').clip?.(host.getNativeWindowHandle(),radius);}catch{}
 // Test runs on other systems can pretend the glass is there, to check what Beam does on it.
 if(smoke&&process.env.PRISM_TEST_BEAM_GLASS)return 'Native Liquid Glass';return result;}
// See-through like Spotlight (2027-01-02): Beam's glass wears only as much wash as its text needs over what is behind
// it. beam-behind.cjs measures the page where Beam will lie, beam-glass.cjs turns that into the wash. A page not
// looked at yet gets what the most demanding page would (on regular glass that is next to nothing), so Beam opens at
// once and is never a dark box first. With Increase Contrast on, Beam keeps the full wash.
let beamSight=null;
function beamBehind(rect){if(accessibility().highContrast)return null;
 const behind=require('./beam-behind.cjs'),glassLook=require('./beam-glass.cjs');beamSight||=behind.createBehind({window:()=>win});
 const sight=beamSight.see(rect),mode=nativeTheme.shouldUseDarkColors?'dark':'light',style=beamAmount()<.2?'clear':'regular';
 // The page light in Beam's corner is the page's theme colour; over glass that is near its limit there is less of it.
 const hex=/^#([0-9a-f]{6})$/i.exec(beamLook().pageLight||''),n=hex?parseInt(hex[1],16):0,lightGrey=hex?behind.grey(n>>16&255,n>>8&255,n&255):null;
 const both=seen=>{const page=seen||glassLook.ANY,wash=glassLook.wash(mode,style,page);return wash==null?null:{wash,light:glassLook.light(mode,style,page,lightGrey)};};
 return {now:both(sight.now),look:()=>sight.look().then(both)};}
// Settings is frosted (0.63, batu): the panel uses the sidebar material, which blurs the page behind it far more than
// Liquid Glass, so the text stays readable over any page; popovers keep Liquid Glass.
const frostedHosts=new WeakSet();
function panelSection(host,section){const frosted=!section.startsWith('quick-');if(frosted===frostedHosts.has(host))return;if(frosted)frostedHosts.add(host);else frostedHosts.delete(host);panelHost(host,true);}
function panelHost(host,again){let result='none';
 if(frostedHosts.has(host)&&!accessibility().reduceTransparency&&settings.material!=='solid'){glassHosts.set(host,()=>panelHost(host,true));
  try{result=require('./native/glass.node').configure(host.getNativeWindowHandle(),'frosted',accent(),corners.window,settings.liquidGlass);}catch{}
  if(smoke&&process.env.PRISM_TEST_PANEL_GLASS)result='Native frosted glass';const on=/^Native/.test(result);if(on!==panelGlass){panelGlass=on;toolWindows?.publish();}toolWindows?.publish();return;}
 if(!again)try{const kind=require('./native/glass.node').popover?.(host.getNativeWindowHandle());if(smoke)console.log('popover window: '+kind);}catch{}
 result=surfaceGlass(host,corners.window,()=>panelHost(host,true));glassHosts.set(host,()=>panelHost(host,true));
 // Test runs on other systems can pretend the glass is there to check the translucent styles.
 if(smoke&&process.env.PRISM_TEST_PANEL_GLASS)result='Native Liquid Glass';
 const on=/^Native/.test(result);if(on!==panelGlass){panelGlass=on;toolWindows?.publish();}}
// Caption buttons on Windows/Linux take the sidebar's colour; the page reports it after each theme change.
const titleBar={color:nativeTheme.shouldUseDarkColors?'#161616':'#f4f5f7',symbol:nativeTheme.shouldUseDarkColors?'#e4e4e4':'#23252c'};
function titleBarOverlay(){return {color:titleBar.color,symbolColor:titleBar.symbol,height:44};}
function titleBarColors(value){if(isMac)return;const hex=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v:null;if(value){titleBar.color=hex(value.color)||titleBar.color;titleBar.symbol=hex(value.symbol)||titleBar.symbol;}
 try{if(win&&!win.isDestroyed())win.setTitleBarOverlay?.(titleBarOverlay());}catch{}}
function accessibility(){return {reduceTransparency:!isMac||settings.reduceTransparency||nativeTheme.prefersReducedTransparency,highContrast:settings.highContrast||nativeTheme.shouldUseHighContrastColors};}
// Power saving (0.40): on battery, in Low Power Mode or while macOS is running hot, background tabs sleep after half
// their usual time (at least a minute), favorite preview cards are not captured and Spectrum does not ask Apple
// Intelligence or Claude to name chapters. Everything returns on power. The glass logo keeps turning on battery (it draws
// only while it moves, so it costs next to nothing); it rests only in Low Power Mode or while the Mac runs hot.
// Electron has no Low Power Mode API, so `pmset -g` is read when the power source changes and when Prism becomes
// active (at most every 30 s); nothing polls.
const power={battery:false,lowPower:false,thermal:'nominal',readAt:0};
function powerSaving(){return power.battery||power.lowPower||power.thermal==='serious'||power.thermal==='critical';}
function powerChanged(){const before=power.saving;power.saving=powerSaving();if(before!==power.saving&&win)emit();}
function readLowPower(force=false){if(!force&&Date.now()-power.readAt<30000)return;power.readAt=Date.now();require('node:child_process').execFile('/usr/bin/pmset',['-g'],{timeout:3000},(error,out)=>{if(error)return;power.lowPower=/^\s*lowpowermode\s+1\b/m.test(String(out));powerChanged();});}
// Smoke runs behave as if plugged in (PRISM_TEST_POWER=real keeps the Mac's real power state): Electron 45 reports
// battery power correctly where 44 said "on AC", so flows that check previews or the turning logo would fail on battery.
// PRISM_TEST_POWER=battery or =low pretends to be on battery or in Low Power Mode.
function watchPower(){if(smoke&&process.env.PRISM_TEST_POWER!=='real'){power.battery=/^(battery|low)$/.test(process.env.PRISM_TEST_POWER||'');power.lowPower=process.env.PRISM_TEST_POWER==='low';powerChanged();return;}try{power.battery=powerMonitor.isOnBatteryPower();power.thermal=powerMonitor.getCurrentThermalState?.()||'nominal';}catch{}powerChanged();
 for(const event of ['on-battery','on-ac'])powerMonitor.on(event,()=>{power.battery=event==='on-battery';powerChanged();readLowPower(true);});
 powerMonitor.on('thermal-state-change',details=>{power.thermal=details?.state||power.thermal;powerChanged();});
 app.on('did-become-active',()=>readLowPower());readLowPower(true);}
function applyAppearance(){
  if(nativeTheme.themeSource!==settings.theme)nativeTheme.themeSource=settings.theme;
  if(!win||win.isDestroyed())return;
  if(!isMac){glass='Solid';titleBarColors();}else try{glass=require('./native/glass.node').configure(win.getNativeWindowHandle(),accessibility().reduceTransparency?'solid':settings.material,accent(),corners.window,settings.liquidGlass);}catch{glass='Native frosted glass';win.setVibrancy(accessibility().reduceTransparency?'under-window':'sidebar');}
  for(const [host,again] of glassHosts)if(host.isDestroyed())glassHosts.delete(host);else again();
  moodboard?.restyle();
}
// Leave fewer traces (0.35, Settings → Prism Shield): ordinary spaces keep no history and no Spectrum, hide
// this Mac's local network address from WebRTC and look names up over encrypted DNS. Cookies and sign-ins stay.
function quiet(tabSpace){return settings.privacyEverywhere?'private':tabSpace;}
function applyPrivacyEverywhere(){const on=!!settings.privacyEverywhere;syncDns();
 for(const t of tabs)if(t.view&&t.space!=='private'&&!t.view.webContents.isDestroyed())t.view.webContents.setWebRTCIPHandlingPolicy(on?'default_public_interface_only':'default');if(on)spectrum.focus(false,'','private');}
function snapshot() {
  const active = tabs.find(t => t.id === activeId);
  const privateMode=space==='private';
  return {welcome:welcomeFlow?.state()||null,cleanup:cleanup&&cleanup.space===space?cleanup.items.filter(x=>x.id!==activeId):null,naturalScroll,popover:{open:toolWindows?.visible()?toolWindows.section():null,returnTo:popoverReturn},account:privateMode?null:accounts.snapshot(),profile:privateMode?null:profile,split:split&&{...split,area:pageArea&&{...pageArea,w:win?.getContentSize()[0],h:win?.getContentSize()[1]}},inspecting:!!inspector?.isOpen(),ai:privateMode?null:ai?.snapshot(),integrations:privateMode?null:integrations?.snapshot()||null,agentAccess:privateMode?null:(()=>{const a=agentAccess?.snapshot();return a?{on:a.on,url:a.url,error:a.error,connections:a.connections}:{on:false,url:'',error:'',connections:[]};})(),updates:updateOverride||updater?.snapshot(),version:require('../package.json').version,displayVersion:require('./beta-report.cjs').displayVersion(require('../package.json')),blocking:blocker?.snapshot(active?.url,privateMode,active?.view?.webContents.id),extras:extras?.snapshot(privateMode)||null,space,privateNetwork:privateNetwork?.snapshot(),normalNetwork:normalNetwork?{...normalNetwork.snapshot(),hosts:siteBypass.hosts().length}:null,tabs: tabs.filter(t=>inSpace(t,space)).map(({view,recovery,restoring,scrollCapturePending,returns,linkClick,openedBy, ...t}) => ({...t,title:t.customTitle||t.title, sleeping: !view && !!t.url,reader:!!reader?.isOn(t.id)})), activeId, glass,panelGlass,settings:{...settings,extensions:undefined},system:{...accessibility(),platform:process.platform,powerSaving:!!power.saving,lowPower:!!(power.lowPower||power.thermal==='serious'||power.thermal==='critical'),dark:nativeTheme.shouldUseDarkColors,accent:privateMode?'#9275b5':accent(),hardwareAcceleration:launchHardwareAcceleration,gpu:app.getGPUFeatureStatus(),restartRequired:settings.hardwareAcceleration!==launchHardwareAcceleration||settings.leanMemory!==launchLeanMemory},extensions:privateMode?[]:services?.extensionRows()||[],sidePanel:privateMode?null:sidePanels?.snapshot()||webPanels?.snapshot()||null,webPanels:privateMode?[]:webPanels?.list()||[],pageNote:!privateMode&&!!active?.url&&pageNotes().has(active.url),downloads:(privateMode?privateServices:services)?.downloads()||[],imageRevision:privateMode?'private':'normal-'+(services?.imageRevision()||0),images:privateMode?{}:services?.images()||{},passwords:privateMode&&!settings.privatePasswords?{message:'Password vault is disabled in Private.'}:passwords?.status()||{},browserPartition:privateMode?'private-disabled':browserPartition,activeWebContentsId:privateMode?-1:active?.view?.webContents.id||-1,bookmarks:privateMode?[]:library.bookmarks,folders:privateMode?[]:library.folders,folderIcons:privateMode?{}:library.folderIcons||{},theme:library.theme,importReport:privateMode?null:library.importReport,importing,sessionRecovery:sessionStore.status(),recentlyClosed:privateMode?[]:recentlyClosed.list(space),spaceTabs:tabs.reduce((n,t)=>{const k=t.space||'personal';n[k]=(n[k]||0)+1;return n;},{}),
    find,designTheme,chromium: process.versions.chrome,chromiumCheck:chromiumCheck.snapshot(), live: tabs.filter(t => t.view).length,archived:privateMode?0:(library.archive||[]).filter(e=>e.space===space).length,reading:privateMode?null:{unread:(library.readingList||[]).filter(e=>!e.readAt).length,total:(library.readingList||[]).length},spectrum:privateMode?null:spectrum.revision(),focus:privateMode?null:focusMode.snapshot(),tempo:privateMode?null:tempoSnapshot(),media:privateMode?null:media?.snapshot()||null,compactReveal,pip:pip?.snapshot()||null,
    ...essentials.snapshot(),
    canBack: !!active?.view?.webContents.navigationHistory.canGoBack(), canForward: !!active?.view?.webContents.navigationHistory.canGoForward()};
}
const stateTransport=createStateTransport({held:true});let emitTimer=null,emitDue=0,lastEmit=0;
// Page title changes (tickers, unread counters) reach the shell at most every 500 ms; everything else goes at once.
function emit() { queueEmit(0); }
function emitLazy() { queueEmit(500); }
function queueEmit(gap) { const due=Math.max(Date.now(),lastEmit+gap);if(emitTimer&&emitDue<=due)return;if(emitTimer){clearTimeout(emitTimer.timeout);clearImmediate(emitTimer.immediate);}emitDue=due;const wait=due-Date.now();emitTimer=wait>0?{timeout:setTimeout(sendState,wait)}:{immediate:setImmediate(sendState)}; }
function sendState() { emitTimer=null;lastEmit=Date.now();if(win&&!win.isDestroyed()&&!win.webContents.isDestroyed()&&!stateTransport.held)win.webContents.send('state',stateTransport.prepare(snapshot()));toolWindows?.publish(); }
function persist() {
  if(restoringSession)return;
  sessionStore.schedule(captureSnapshot(tabs,activeId,selectedInSpace));if(tabs.length>=20)cleanupSoon();if(!settings.privacyEverywhere)spectrum.moment(tabs);
  if(integrations){integrations.changed();integrations.tab(tabs.find(t=>t.id===activeId));}
}
function captureNavigation(t){
 if(t.space==='private'||t.restoring||!t.view?.webContents||t.view.webContents.isDestroyed())return;
 const wc=t.view.webContents,current=recoveryURL(wc.getURL());if(!current||current!==recoveryURL(t.url))return;
 try{const navigation=navigationRecord({entries:wc.navigationHistory.getAllEntries(),index:wc.navigationHistory.getActiveIndex()},current,t.title);const scroll=scrollRecord(t.recovery?.scroll,current);t.recovery={navigation,...(scroll?{scroll}:{})};}catch{}
}
async function captureScroll(t){
 if(!t||t.space==='private'||!t.view||t.loading||t.restoring||t.scrollCapturePending)return false;
 const view=t.view,wc=view.webContents,version=t.navigationVersion;if(wc.isDestroyed())return false;
 t.scrollCapturePending=true;
 try{
  const value=await Promise.race([wc.executeJavaScriptInIsolatedWorld(999,[{code:'({url:location.href,x:scrollX,y:scrollY})'}]),new Promise(resolve=>{const timeout=setTimeout(()=>resolve(null),1000);timeout.unref?.();})]);
  if(t.view!==view||wc.isDestroyed()||t.navigationVersion!==version||t.restoring)return false;
  const scroll=scrollRecord(value,recoveryURL(t.url));if(!scroll||JSON.stringify(scroll)===JSON.stringify(t.recovery?.scroll))return false;
  captureNavigation(t);t.recovery={...t.recovery,scroll};persist();return true;
 }catch{return false;}finally{t.scrollCapturePending=false;}
}
function restoreSession(saved){
 restoringSession=true;if(spaceLocked(space))space=firstOpenSpace();
 try{
  if(saved)for(const item of saved.tabs){const t=makeTab(item.url,false,validSpace(settings.spaces,item.space)?item.space:homeSpace());t.title=item.title;t.customTitle=item.customTitle||'';t.keepAwake=item.keepAwake;t.pinned=item.pinned;if(item.group&&!item.pinned){t.group=item.group;t.groupName=item.groupName||'Group';}if(t.pinned){t.home=item.home||item.url;t.homeTitle=item.homeTitle||item.title;t.parked=!!item.parked;}if(Number.isFinite(item.lastUsed)&&item.lastUsed<=Date.now())t.lastUsed=item.lastUsed;t.recovery={navigation:item.navigation,scroll:item.scroll};if(item.favoriteId&&library.bookmarks.some(b=>b.id===item.favoriteId))t.favoriteId=item.favoriteId;}
  // A locked space stays closed at launch too: a tab of an open space comes to the front instead.
  let front=tabs[Math.max(0,Math.min(saved?.activeIndex||0,tabs.length-1))];if(front&&spaceLocked(front.space))front=tabs.find(t=>inSpace(t,space)&&!t.parked);
  if(front)selectTab(front.id);else if(saved)showEmptySpace();else makeTab();
 }finally{restoringSession=false;persist();}
 tabs.filter(t=>t.keepAwake&&!t.view).forEach((t,i)=>setTimeout(()=>{if(tabs.includes(t)&&!t.view){wakeKeptAwake(t);emit();}},4000+i*1500));
}
const preconnected=new Map();function preconnect(url){try{const {protocol,origin}=new URL(url);if(!/^https?:$/.test(protocol)||Date.now()-(preconnected.get(origin)||0)<30000)return;preconnected.delete(origin);preconnected.set(origin,Date.now());if(preconnected.size>100)preconnected.delete(preconnected.keys().next().value);session.fromPartition(browserPartition).preconnect({url:origin,numSockets:1});}catch{}}
let pageArea=null,popoverReturn=null,popoverSeq=0,savePrompt=null;
// With the address bar in the sidebar (0.32) there is no toolbar above the page; a collapsed sidebar brings the toolbar back.
// Compact mode (0.32, compact-ui.js): no toolbar and no sidebar until the pointer reaches the window's left edge; the
// sidebar (with the address bar in it) then slides back and leaves again when the pointer does.
let compactReveal=false;
function toolbarTop(){return settings.compactMode||settings.addressBar==='sidebar'&&!settings.sidebarCollapsed?6:52;}
// Close, minimise and zoom sit where Safari has them (measured on macOS 27): 19 pt from the left and the top, so their
// line is the middle of the 52 pt toolbar (style.css --toolbar).
const WINDOW_BUTTONS={x:19,y:19};
// 0.40.1: tabs stay in the window's view tree and are only hidden again. Taking hidden tabs out of the tree (0.40.0)
// made Prism crash and quit on its own.
function showTabView(view,visible){view.setVisible(visible);}
// Reader (0.45): after a page loads, a cheap check decides whether the address bar offers Reader. Pages that build
// their article late (single-page sites) are checked again a moment later.
const readerTimers=new WeakMap();
function readerProbe(t){clearTimeout(readerTimers.get(t));if(!reader||!/^https?:/.test(t.url||''))return;const run=async later=>{const wc=t.view?.webContents;if(!wc||wc.isDestroyed()||wc.isLoading()&&!later)return;const able=await reader.probe(wc);if(!tabs.includes(t))return;
 if(able!==!!t.readerable){t.readerable=able;if(inSpace(t,space))emitLazy();}if(!able&&!later){const timer=setTimeout(()=>run(true),2500);timer.unref?.();readerTimers.set(t,timer);}};const timer=setTimeout(()=>run(false),600);timer.unref?.();readerTimers.set(t,timer);}
// 0.1.1: view-slide.cjs. The second page of a split comes in from its own side, and goes out there when the split ends.
const {createSlides,IN_MS}=require('./view-slide.cjs'),slides=createSlides({reduced:()=>!!settings.reduceMotion||systemPreferences.getAnimationSettings().prefersReducedMotion});
// The sidebar lies left of the pages and the toolbar above them, and a page view would cover both. So only the second
// page ever moves: it slides in and out on the free side, or over the first page to take its place.
const splitAxis=()=>split.mode==='horizontal'?'y':'x',splitDocked=()=>split.mode!=='horizontal'&&pageArea.x+pageArea.width<win.getContentSize()[0]-8;
function splitIn(t){if(!t?.view||!pageArea||splitLayout.isMulti(split)||splitDocked())return;const [first,second]=splitBounds(pageArea,split.mode,split.ratio),axis=splitAxis(),by={[axis]:axis==='y'?second.height+8:second.width+8};
 if(split.ids[1]===t.id){slides.enter(t.view,by);return;}
 // The new page is the first one: the page that was here moves off it, to the second place.
 const moved=tabs.find(x=>x.id===split.ids[1]);if(moved?.view){win.contentView.addChildView(moved.view);slides.enter(moved.view,{[axis]:first[axis]-second[axis]});}}
function endSplit(gone){if(!split)return;if(splitLayout.isMulti(split)){split=gone?splitLayout.withoutPage(split,gone.id):null;layout();emit();return;}const axis=splitAxis(),docked=pageArea?splitDocked():true,first=split.ids[0]===gone?.id,stays=tabs.find(t=>t.id===split.ids.find(id=>id!==gone?.id)),view=gone?.view,live=!!view?._prismVisible&&!docked&&!!stays?.view;
 const done=()=>{if(gone?.view===view&&view&&!view.webContents.isDestroyed()){view._prismBounds='';layout();}};
 if(live&&first){const by={[axis]:stays.view.getBounds()[axis]-pageArea[axis]};split=null;win.contentView.addChildView(stays.view);slides.enter(stays.view,by);slides.leave(view,{},done,{ms:IN_MS});}
 else if(live){const b=view.getBounds(),end=pageArea[axis]+(axis==='y'?pageArea.height:pageArea.width)+8;split=null;win.contentView.addChildView(view);slides.leave(view,{[axis]:end-b[axis]},done);}
 else split=null;
 layout();emit();}
function layout() {
 if(!win||win.isDestroyed())return;
 const [w,h]=win.getContentSize(),left=(settings.compactMode?!compactReveal:settings.sidebarCollapsed)?6:Math.min(resizeWidth??settings.sidebarWidth,w-400);
 if(split&&!split.ids.every(id=>tabs.some(t=>t.id===id&&inSpace(t,space)))){for(const id of [...split.ids])if(!tabs.some(t=>t.id===id&&inSpace(t,space)))split=splitLayout.withoutPage(split,id);if(split&&!split.ids.every(id=>tabs.some(t=>t.id===id&&inSpace(t,space))))split=null;}
 const multi=splitLayout.isMulti(split),bar=multi?0:split||inspector?.isOpen()?34:0,inspectorWidth=0,top=toolbarTop();
 const panelWidth=space==='private'?0:sidePanels?.reserve()||webPanels?.reserve()||0;
 const area={x:left,y:top+bar,width:Math.max(1,w-left-6-panelWidth-(inspectorWidth?inspectorWidth+8:0)),height:Math.max(1,h-top-6-bar)};pageArea=area;if(savePrompt?.visible())savePrompt.place();
 // Three or four pages (split-layout.cjs): each page has its own name strip, so the bar above them is not needed.
 if(multi){split.geometry=splitLayout.multiPanes(area,split.mode,split.ids.length,split.sizes);}else if(split)delete split.geometry;
 const pair=multi?split.geometry.panes:split?splitPanes(area,split.mode,split.pull??split.ratio,splitDocked()):null;
 const buttons=!(settings.compactMode&&!compactReveal);if(win._prismButtons!==buttons){win.setWindowButtonVisibility?.(buttons);win._prismButtons=buttons;}
 for(const t of tabs)if(t.view&&!t.pip){const full=htmlFullscreen===t.view.webContents;const visible=!overlay&&!resizeCover&&(htmlFullscreen?full:split?split.ids.includes(t.id):t.id===activeId);const bounds=full?{x:0,y:0,width:w,height:h}:pair&&split.ids.includes(t.id)?pair[split.ids.indexOf(t.id)]:t.arriving?{...area,x:w-1,y:h-1}:area;const radius=full?0:corners.page;if(t.view._prismRadius!==radius){t.view.setBorderRadius(radius);t.view._prismRadius=radius;}if(slides.leaving(t.view)){if(!visible)continue;slides.stop(t.view);t.view._prismBounds='';}const key=JSON.stringify(bounds),at=visible?slides.at(t.view,bounds):bounds;if(visible&&t.view._prismBounds!==key){t.view.setBounds(at);t.view._prismBounds=key;}if(t.view._prismVisible!==visible){showTabView(t.view,visible);t.view._prismVisible=visible;}}
 sidePanels?.place(area,!overlay&&!htmlFullscreen&&space!=='private');webPanels?.place(area,!sidePanels?.snapshot()&&!overlay&&!htmlFullscreen&&space!=='private');reader?.place(area,!overlay&&!resizeCover&&!htmlFullscreen&&!split,activeId);peek?.follow();if(find.open)findWindow?.place(!overlay&&!htmlFullscreen);
 inspector?.layout({x:w-inspectorWidth-6,y:top+bar,width:Math.max(1,inspectorWidth),height:Math.max(1,h-top-6-bar)},!overlay&&!resizeCover&&!htmlFullscreen);
}

// Toolbar click on an extension without a popup, as in Chrome: openPanelOnActionClick toggles its side panel, otherwise
// chrome.action.onClicked goes to the extension (Claude opens its panel from there). With neither, Prism toggles the panel.
// An MV3 extension's service worker may be asleep (or still starting after install), and its onClicked listener is
// only known once it runs: wake it and give it up to two seconds before deciding there is no listener (0.34).
// Extension keyboard shortcuts (manifest "commands", 0.57): Claude in Chrome's ⌘E opens and closes its side panel.
function extensionShortcut(input){
 if(input?.type!=='keyDown'||!(input.meta||input.control||input.alt)||!extensionApi||!services)return false;
 const ses=session.fromPartition(browserPartition),enabled=new Set(services.extensionRows().filter(e=>e.loaded&&e.enabled!==false).map(e=>e.id));
 const hit=require('./extension-apis.cjs').commandFor(ses.extensions.getAllExtensions().filter(e=>enabled.has(e.id)),input);if(!hit)return false;
 if(hit.name==='_execute_action'||hit.name==='_execute_browser_action'){action('extension-action',{id:hit.extensionId}).catch(()=>{});return true;}
 const t=tabs.find(t=>t.id===activeId),tab=t?.view&&t.space!=='private'?extensionApi.ctx.store.tabDetailsCache.get(t.view.webContents.id)||extensionApi.api?.tabs?.getTabDetails(t.view.webContents):undefined;
 extensionApi.ctx.router.sendEvent(hit.extensionId,'commands.onCommand',hit.name,tab);return true;}
async function sideAction(id){
 const router=extensionApi.ctx.router,listens=()=>(router.listeners?.get('browserAction.onClicked')||[]).some(l=>l.extensionId===id);
 if(!listens()&&!sidePanels.behavior(id).openPanelOnActionClick){const ext=services.extensionRows().find(e=>e.id===id);const ses=session.fromPartition(browserPartition);
  if(ext?.serviceWorker){try{await ses.serviceWorkers.startWorkerForScope('chrome-extension://'+id+'/');}catch{}for(let i=0;i<20&&!listens();i++)await new Promise(r=>setTimeout(r,100));}}
 const t=tabs.find(t=>t.id===activeId),listening=listens();
 if(sidePanels.behavior(id).openPanelOnActionClick||(!listening&&sidePanels.has(id))){sidePanels.toggle(id);return true;}
 if(!t?.view||t.space==='private')return {error:'Open a page first.'};
 router.sendEvent(id,'browserAction.onClicked',extensionApi.ctx.store.tabDetailsCache.get(t.view.webContents.id)||{id:t.view.webContents.id});return true;
}
// "What's New" after an update: a small native window whose glass logo turns in first (the update sequence), then the
// release items from the bundled RELEASE notes. Shown once per version; Settings → Updates reopens it.
// Trackpad gestures (0.27): two-finger swipe between pages (src/gesture-preload.cjs), three-finger swipe, pinch and
// smart zoom. They follow Prism's setting and macOS's "Swipe between pages" (on unless the user turned it off).
let systemSwipe=true,naturalScroll=true;
const off=out=>/^\s*(0|false|no)\s*$/i.test(out);
// Swipes follow the fingers, so they need macOS's natural scrolling setting (on unless turned off) to read wheel deltas.
function readSystemSwipe(){const run=require('node:child_process').execFile;run('/usr/bin/defaults',['read','-g','AppleEnableSwipeNavigateWithScrolls'],(error,out)=>{systemSwipe=error?true:!off(out);});
 run('/usr/bin/defaults',['read','-g','com.apple.swipescrolldirection'],(error,out)=>{const value=error?true:!off(out);if(value!==naturalScroll){naturalScroll=value;emit();}});}
// Added to each frame of a page as it loads (0.39.3): frame preloads run in the top frame only, and the top frame never
// sees wheel events (or even the pointer) over a cross-origin frame, so a frame passes its sideways wheel events up to it, with whether it could scroll that way itself. It only reports
// wheel deltas the top frame would otherwise not see; at worst a frame could fake a swipe, which is no more than its
// own history.back().
const swipeForwarder=`(()=>{if(window.__prismSwipeForward||window===top)return;window.__prismSwipeForward=1;let until=0;
 const can=(t,dx)=>{const ok=n=>dx>0?n.scrollLeft+n.clientWidth<n.scrollWidth-1:n.scrollLeft>0;
  for(let n=t instanceof Element?t:null;n;n=n.parentElement||(n.getRootNode() instanceof ShadowRoot?n.getRootNode().host:null))if(n.scrollWidth>n.clientWidth+1&&/(auto|scroll|overlay)/.test(getComputedStyle(n).overflowX)&&ok(n))return true;
  const p=document.scrollingElement;return !!p&&p.scrollWidth>p.clientWidth+1&&ok(p);};
 addEventListener('wheel',e=>{if(!e.isTrusted||e.ctrlKey)return;const now=performance.now();if(!e.deltaX&&now>until)return;until=now+250;
  try{top.postMessage({prismSwipeWheel:1,dx:e.deltaX,dy:e.deltaY,l:can(e.target,-1),r:can(e.target,1),prevented:e.defaultPrevented},'*');}catch{}},{passive:true});})();`;
const swipeEnabled=()=>settings.trackpadGestures&&systemSwipe;
// Every session that holds tabs passes through here, so this is also where file: addresses are turned away (session-files.cjs).
function registerGestures(ses){require('./session-files.cjs').refuseFiles(ses);ses.registerPreloadScript({id:'prism-gestures',type:'frame',filePath:path.join(__dirname,'gesture-preload.cjs')});ses.registerPreloadScript({id:'prism-shield',type:'frame',filePath:path.join(__dirname,'shield-preload.cjs')});}
function applyPinch(wc){if(wc&&!wc.isDestroyed())wc.setVisualZoomLevelLimits(1,settings.trackpadGestures?3:1).catch(()=>{});}
function swipeRequest(event,value){const t=tabs.find(t=>t.view?.webContents===event.sender);if(!t||(t.id!==activeId&&!split?.ids.includes(t.id))||event.senderFrame!==event.sender.mainFrame)return null;
 const history=event.sender.navigationHistory;
 // The arrow wears the space's colour (or the theme's accent) and follows light/dark (0.38.2).
 if(value?.type==='query'){const sp=settings.spaces.find(x=>x.id===t.space),hex=/^#[0-9a-f]{6}$/i.test(sp?.color||'')?sp.color:t.space==='private'?'#9275b5':accent();return {accent:hex,dark:nativeTheme.shouldUseDarkColors,enabled:swipeEnabled(),natural:naturalScroll,back:history.canGoBack(),forward:history.canGoForward(),reduceMotion:!!settings.reduceMotion||systemPreferences.getAnimationSettings().prefersReducedMotion};}
 // A swipe now goes as soon as it is clearly past the line (0.44), so the rest of the same finger movement lands on the
 // page it went to; a second swipe within 1 s (0.50, was 700 ms) is taken as that remainder or its momentum and ignored.
 if(value?.type==='go'&&swipeEnabled()){const now=Date.now();if(now-(t.swipedAt||0)<1000)return null;t.swipedAt=now;if(value.dir==='back'&&history.canGoBack())history.goBack();else if(value.dir==='forward'&&history.canGoForward())history.goForward();}
 return null;}
// The window opens where it was last closed (0.40), if that place is still on a connected display; else at 1240×820.
const frameFile=path.join(app.getPath('userData'),'window-frame.json');let frameTimer=null;
function windowFrame(){const fallback={width:1240,height:820};if(smoke)return fallback;try{const f=JSON.parse(fs.readFileSync(frameFile,'utf8'));if(![f.x,f.y,f.width,f.height].every(Number.isFinite)||f.width<760||f.height<560)return fallback;
 const area=screen.getDisplayMatching(f).workArea,overlap=Math.min(f.x+f.width,area.x+area.width)-Math.max(f.x,area.x)>=200&&Math.min(f.y+f.height,area.y+area.height)-Math.max(f.y,area.y)>=100;return overlap?{x:Math.round(f.x),y:Math.round(f.y),width:Math.round(f.width),height:Math.round(f.height)}:fallback;}catch{return fallback;}}
function saveFrame(now=false){if(welcomeFlow?.state().compact)return;if(smoke||!win||win.isDestroyed()||win.isFullScreen()||win.isMinimized())return;clearTimeout(frameTimer);frameTimer=null;const write=()=>{try{fs.writeFileSync(frameFile,JSON.stringify(win.getNormalBounds()),{mode:0o600});}catch{}};if(now)write();else{frameTimer=setTimeout(()=>{frameTimer=null;if(win&&!win.isDestroyed())write();},1000);frameTimer.unref?.();}}
let whatsNewWindow=null;
function showWhatsNew(){
 if(whatsNewWindow&&!whatsNewWindow.isDestroyed()){whatsNewWindow.focus();return;}
 const version=require('../package.json').version,flow=require('./update-flow.js');let notes={version,date:'',items:[]};
 try{notes=flow.releaseNotes(fs.readFileSync(path.join(__dirname,'..','RELEASE-'+version+'.md'),'utf8'),version);}catch{}
 // The window shows the six biggest changes (the release notes list them most important first); the full story is a
 // release notes page in a tab (0.36).
 const data={version:require('./beta-report.cjs').displayVersion(require('../package.json')),date:notes.date,items:notes.items.slice(0,6),more:notes.items.length>6,language:settings.language,dark:nativeTheme.shouldUseDarkColors,reduceMotion:!!settings.reduceMotion||accessibility().reduceMotion};
 const [wx,wy]=win.getPosition(),[ww]=win.getSize(),width=460,height=Math.min(700,420+Math.min(6,notes.items.length)*56);
 whatsNewWindow=new BrowserWindow({parent:win,width,height,x:Math.round(wx+(ww-width)/2),y:wy+90,show:false,resizable:false,minimizable:false,maximizable:false,fullscreenable:false,...(isMac?{titleBarStyle:'hiddenInset',vibrancy:'under-window',visualEffectState:'active',transparent:true,backgroundColor:'#00000000'}:{autoHideMenuBar:true,backgroundColor:nativeTheme.shouldUseDarkColors?'#121212':'#f4f5f7'}),title:translate(settings.language,'What’s New'),webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false}});
 const wc=whatsNewWindow.webContents;wc.setWindowOpenHandler(()=>({action:'deny'}));wc.on('will-navigate',(e,url)=>{e.preventDefault();if(url===require('./release-notes.cjs').URL){whatsNewWindow?.close();action('release-notes');}});
 whatsNewWindow.once('ready-to-show',()=>whatsNewWindow?.show());whatsNewWindow.once('closed',()=>{whatsNewWindow=null;});
 require('./window-look.cjs').clearCanvas(whatsNewWindow);whatsNewWindow.loadFile(path.join(__dirname,'whats-new.html'),{query:{data:JSON.stringify(data)}}).catch(()=>{});
}
function checkWhatsNew(){
 const decision=require('./update-flow.js').whatsNew({current:require('../package.json').version,seen:settings.whatsNewSeen,onboarded:settings.onboardingComplete});
 if(decision.record){settings.whatsNewSeen=decision.record;saveSettings();}
 if(decision.show&&!smoke)setTimeout(()=>betaReport.afterCrashOffer().then(()=>{if(win&&!win.isDestroyed())showWhatsNew();}),900);
}
function queueFavoriteThumbnail(t){if(t&&!power.saving&&t.space!=='private'&&settings.favoriteStyle==='cards'&&library.bookmarks.some(b=>b.favorite&&b.url===t.url))setImmediate(()=>services?.thumbnail(t));}
let externalLinks=null;const externalLinkHooks={prompt:p=>externalPrompt(p),open:url=>smoke?Promise.resolve():shell.openExternal(url,{activate:true})};
// Hands app links (a sign-in page returning to myapp://…) to macOS after the user agrees; never navigates the tab to them.
function openExternalLink(wc,url,isPrivate){if(!externalLinks||wc.isDestroyed())return;externalLinks.request({url,from:wc.getURL(),isPrivate,source:wc.id}).catch(()=>{});}
function externalPrompt({app:name,site,canRemember}){const t=text=>translate(settings.language,text),host=site?new URL(site).host:t('This page');if(win&&!win.isDestroyed()&&win.isMinimized())win.restore();win?.focus();return dialog.showMessageBox(win,{type:'question',message:t('Open “{app}”?').replace('{app}',name),detail:t('{site} wants to open this link with {app}.').replace('{site}',host).replace('{app}',name),buttons:[t('Cancel'),t('Open {app}').replace('{app}',name)],defaultId:1,cancelId:0,...(canRemember?{checkboxLabel:t('Always allow {site} to open these links').replace('{site}',host)}:{})}).then(r=>({open:r.response===1,remember:r.checkboxChecked}));}
// OAuth popups keep window.opener so the sign-in page can postMessage back and close itself.
// Open in background (0.35): a middle click, ⌘-click or the link menu opens the page next to the tab it came from and
// starts loading it there, while you stay where you are.
function openInBackground(url,opener){const t=makeTab(url,false,opener.space);const after=tabs.indexOf(opener);if(after>=0){tabs.splice(tabs.indexOf(t),1);let at=after+1;while(tabs[at]&&tabs[at].openedBy===opener.id)at++;tabs.splice(at,0,t);}t.openedBy=opener.id;t.lastUsed=Date.now();
 warming=t;try{attach(t);}finally{warming=null;}const front=tabs.find(x=>x.id===activeId);if(front?.view?.inExtensions)extensionApi?.selectTab(front.view.webContents);persist();emit();feedback('background-tab');return t;}
// Google Lens takes an uploaded image as a form post, as Chrome sends it; the new tab makes that request when it loads.
function lensSearch(png){const boundary='----PrismLens'+randomUUID().replace(/-/g,''),body=Buffer.concat([Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="encoded_image"; filename="image.png"\r\nContent-Type: image/png\r\n\r\n`),png,Buffer.from(`\r\n--${boundary}--\r\n`)]);
 const t=makeTab('https://lens.google.com/',false,space);t.title='Google Lens';t.pendingPost={url:'https://lens.google.com/v3/upload?ep=ccm&s=&st='+Date.now(),body,type:'multipart/form-data; boundary='+boundary};selectTab(t.id);persist();}
// Beam's assistant (0.37, Apple Intelligence since 0.38): a question or a request in plain words. Claude or Apple
// Intelligence picks the tab, bookmark, page or action that does it (from what Beam found), or answers in a few sentences.
// Memory phrases in Beam (0.71): "remember …", "forget …", "what do you know about me". Works without any AI.
function memoryAnswer(said){if(!userMemory?.loaded)return menuLabel('Memory is still loading.');
 try{if(said.kind==='remember'){const f=userMemory.remember(said.text);return menuLabel('Remembered: {text}').replace('{text}',f.text);}
  if(said.kind==='forget')return userMemory.forget(said.text)?menuLabel('Forgotten.'):menuLabel('Nothing like that in memory.');
  const l=userMemory.list(),n=l.facts.length+l.habits.length+(l.renames.length?1:0)+(l.groups.length?1:0);setImmediate(()=>{toolWindows?.open('ai').then(()=>toolWindows.get()?.webContents.send('open-panel','ai')).catch(()=>{});});
  return n?menuLabel('Prism remembers {n} things. See them in Settings → AI & assistants.').replace('{n}',n):menuLabel('Nothing yet. Say “remember …” to tell Prism something.');}catch(error){return menuLabel(error.message);}}
async function beamAsk(query,onPartial=null){
 {const said=space!=='private'&&require('./user-memory.cjs').memoryCommand(query);if(said)return {answer:memoryAnswer(said)};}
 if(space==='private'||!ai?.beamName())return {answer:menuLabel('Choose Claude or Apple Intelligence in Settings → AI & assistants to ask Beam.')};
 const candidates=require('./command-bar.cjs').rank(query,commandEntries(query),40).filter(e=>e.kind!=='ai'&&e.kind!=='go').map(e=>({id:e.id,kind:e.kind,title:String(e.title).slice(0,120),...(e.detail?{address:String(e.detail).slice(0,200)}:{})}));
 // The on-device model does best with a short list: what matched the words, then Prism's actions.
 const local=ai.beamName()==='Apple Intelligence',items=[...candidates.slice(0,local?12:40),...commandActions().map(({id,title})=>({id,kind:'action',title})).filter(a=>!candidates.some(c=>c.id===a.id))].slice(0,local?30:80);
 // A plain question is answered, never turned into an action (the on-device model sometimes reached for one).
 const {QUESTION}=require('./beam-context.cjs'),question=QUESTION.test(query.trim());
 // Smarter Beam (0.64): the open tabs and history pages that match go along as sources, with the text of the tabs you
 // have looked at, and the answer names the ones it used.
 const context=beamContext?await beamContext.gather(query,{history:settings.privacyEverywhere?[]:spaceHistory(),small:local}).catch(()=>null):null,sources=context?.sources||[];
 try{const memory=userMemory?.forPrompt('beam')||[],withMemory=memory.length?{memory}:{};const result=sources.length?await ai.beamGrounded({request:query,now:new Date().toString().slice(0,21),items:question?[]:items,sources,...withMemory},{onPartial}):await ai.beam({request:query,items:question?[]:items,...withMemory},{onPartial});
  if(result.run&&!question&&[...items,...sources].some(c=>c.id===result.run)){setImmediate(()=>Promise.resolve(commandRun(result.run,{query,alt:false})).catch(()=>{}));return {ran:true};}
  const used=[...new Set(Array.isArray(result.sources)?result.sources:[])].map(id=>sources.find(x=>x.id===id)).filter(Boolean).slice(0,4).map(x=>({id:x.id,kind:x.kind,title:x.title,url:x.url}));
  return {answer:String(result.answer||'').slice(0,4000)||menuLabel('No answer came back.'),sources:used};
 }catch(error){return {answer:error.message};}
}
// Windows opened by Private pages, closed with the Private session.
const privatePopups=new Set();
function guardPopup(child,t){const wc=child.webContents,isPrivate=t.space==='private';if(isPrivate){privatePopups.add(child);child.once('closed',()=>privatePopups.delete(child));}wc.setWindowOpenHandler(({url})=>{if(/^https?:\/\//i.test(url))makeTab(url,true,t.space);else openExternalLink(wc,url,isPrivate);return {action:'deny'};});for(const event of ['will-navigate','will-redirect'])wc.on(event,(e,url)=>{if(!allowedTabURL(url)){e.preventDefault();openExternalLink(wc,url,isPrivate);}});const close=()=>{if(!child.isDestroyed())child.destroy();};win.once('closed',close);child.once('closed',()=>win?.removeListener('closed',close));}
// Granted without a prompt, as in Chrome: Chromium itself requires a click or key press before a page can write the
// clipboard or lock the pointer, and Esc always releases the pointer. Reading the clipboard asks (site-permissions.cjs).
// File access ("fileSystem") follows the file or folder the user just picked in the macOS open/save panel, which is
// the consent; denying it made upload buttons on sites using the File System Access API do nothing.
const openWithoutPrompt=new Set(['mediaKeySystem','clipboard-sanitized-write','pointerLock','fileSystem','display-capture','keyboardLock','speaker-selection']);
// Failed loads (0.1 Beta): a page that can't be reached gets Prism's own error page (error-page.cjs) instead of a white
// page and a raw "ERR_…" toast. A load that turned into a download is not an error: the tab goes back to what it showed.
const netError=error=>/^ERR_/.test(String(error?.code||''));
function pageFailed(t,wc,code,description,url){
 // HTTPS first (web-privacy.cjs): the secure version of an http:// address didn't load, so the plain one opens.
 const plain=!wc.isDestroyed()&&webPrivacy?.failed(wc.id,url,code);if(plain){wc.loadURL(plain).catch(()=>{});return;}
 const errorPage=require('./error-page.cjs');
 if(errorPage.quiet(code)||Date.now()-(t.downloadAt||0)<5000||wc.isDestroyed())return;
 if(essentials.failed(t,wc,code,description,url))return;t.failed={code,description};t.error='';emit();
 wc.executeJavaScript(errorPage.script({code,description,url,lang:settings.language,dark:nativeTheme.shouldUseDarkColors,colors:designTheme?.[nativeTheme.shouldUseDarkColors?'dark':'light']})).catch(()=>{});
}
function downloadStarted(wc){
 const t=tabs.find(x=>x.view?.webContents===wc);if(!t)return;t.downloadAt=Date.now();t.error='';t.failed=null;
 // A blank tab that only fetched a file (an address typed into a new tab) goes back to the start page instead of staying white.
 setTimeout(()=>{if(t.view?.webContents!==wc||wc.isDestroyed()||wc.getURL()||wc.navigationHistory.canGoBack())return;t.url='';t.title=translate(settings.language,'New tab');t.favicon='';dispose(t);emit();persist();},800);
 emit();persist();
}
function ownPageLink(wc,url){try{return /^prism-notes:$/.test(new URL(url).protocol)&&new URL(wc.getURL()).protocol==='prism-notes:'||essentials.claims(wc,url);}catch{return false;}}
function allowedTabURL(url){try{const parsed=new URL(url);return ['http:','https:'].includes(parsed.protocol)||(parsed.protocol==='chrome-extension:'&&!!session.fromPartition(browserPartition).extensions.getExtension(parsed.hostname))||url==='about:blank';}catch{return false;}}
function pageWebPreferences(isPrivate,kept=false,tabSpace=null){return {session:kept?keptSession():isPrivate?privateSession:spaceSession(tabSpace),disableDialogs:smoke,safeDialogs:true,preload:path.join(__dirname,'page-preload.cjs'),nodeIntegration:false,nodeIntegrationInSubFrames:true,contextIsolation:true,sandbox:true,webSecurity:true,allowRunningInsecureContent:false};}
// Profiles (0.70, profiles.cjs): a space that uses its own profile opens its tabs in that profile's session, with its
// own cookies, sign-ins and site data. Spaces on the main profile keep 'persist:prism', as before. Extensions stay in
// the main profile: tabs in another profile run without them (electron-chrome-extensions is set up for one session).
const profileSessions=new Map();
// Sign-ins live in cookies and local storage, which Chromium writes to disk a few seconds late. Prism can end with
// app.exit (installing an update, or the quit timeout), which skips that, so every lasting session is written first.
function flushSessions(){const list=[session.fromPartition(browserPartition),...profileSessions.values(),keptPrivate].filter(Boolean);
 return Promise.allSettled(list.flatMap(ses=>[ses.cookies.flushStore(),Promise.resolve().then(()=>ses.flushStorageData())]));}
const spaceProfile=tabSpace=>{const id=profilesLib.profileOf(settings.spaces,tabSpace);return id&&settings.profiles?.some(p=>p.id===id)?id:'';};
const mainProfileTab=t=>t.space!=='private'&&!spaceProfile(t.space);
const spaceSession=tabSpace=>profileSession(spaceProfile(tabSpace));
function profileSession(id){if(!id)return session.fromPartition(browserPartition);
 const part=profilesLib.partitionFor(id,{main:browserPartition,smoke});let ses=profileSessions.get(part);if(ses)return ses;
 ses=session.fromPartition(part);profileSessions.set(part,ses);setupProfileSession(ses);return ses;}
// The same page handling as the main profile: site permissions and devices (shared, per site), passkeys, screen
// sharing, gestures, Prism Shield, Google's sign-in user agent, downloads into the one list, and release notes.
let passkeyPicker=null,registerNotes=null;
// Prism's own request-header changes: the Google sign-in identity (0.61), then no cookies for other sites (0.70,
// web-privacy.cjs). Electron allows one listener per session, so this runs from the one that each session has.
// History → Clear Browsing Data… (⇧⌘⌫): Settings opens on History with its Clear browsing data card open. Settings
// already showing History stays open (opening the same pane again would close it).
async function openClearData(){if(!toolWindows)return;if(!(toolWindows.visible()&&toolWindows.section()==='history'))await toolWindows.open('history');await toolWindows.get()?.webContents.executeJavaScript('window.prismClearData?.open()').catch(()=>{});}
function ownHeaders(details){const google=googleIdentity.headers(details);return webPrivacy?.requestHeaders(details,google||details.requestHeaders)||google;}
// Cookies that other sites answer with are dropped (web-privacy.cjs); send also takes over the request listener.
function guardCookies(ses,send=true){ses.webRequest.onHeadersReceived((details,callback)=>{let own=null;try{own=webPrivacy?.responseHeaders(details);}catch{}callback(own?{responseHeaders:own}:{});});
 if(send)ses.webRequest.onBeforeSendHeaders((details,callback)=>{let own=null;try{own=webPrivacy?.requestHeaders(details);}catch{}callback(own?{requestHeaders:own}:{});});}
function setupProfileSession(ses){
 ses.setPermissionRequestHandler((wc,p,cb,d)=>{if(p==='fullscreen'){cb(allowFullscreen(wc));return;}if(openWithoutPrompt.has(p)){cb(true);return;}if(p==='openExternal'){cb(false);if(d?.externalURL)openExternalLink(wc,d.externalURL,false);return;}if(!permissions){cb(false);return;}permissions.request(wc,p,cb,d).catch(()=>{});});
 ses.setPermissionCheckHandler((wc,p,url,d)=>p==='fullscreen'?allowFullscreen(wc):openWithoutPrompt.has(p)||!!devices?.check(wc,p,url)||!!permissions?.check(wc,p,url,d));
 if(passkeyPicker)ses.on('select-webauthn-account',passkeyPicker);
 devices?.attach(ses);shareScreen(ses);registerGestures(ses);
 blocker?.bind(ses,false,details=>siteBypass.observe(details));
 ses.webRequest.onBeforeSendHeaders((details,callback)=>{let own=null;try{own=ownHeaders(details);}catch{}callback(own?{requestHeaders:own}:{});});guardCookies(ses,false);
 ses.on('will-download',(_e,_item,wc)=>{try{if(wc)downloadStarted(wc);}catch{}});ses.on('will-download',(...args)=>services?.onDownload?.(...args));
 try{registerNotes?.(ses);}catch(error){console.error('profile notes',error);}
}
// After a space changes profile (or its profile is deleted), its open pages reopen in the new session.
// Spaces and profiles as a linked iPhone changed them (direct-stores.cjs). A space deleted there leaves its tabs here, in
// the first space: what is open on this Mac is this Mac's.
function placesFromPhone({spaces,profiles,erased}){const before=settings.spaces,profileOf=(list,id)=>list.find(s=>s.id===id)?.profile||'';settings.spaces=spaces;settings.profiles=profiles;saveSettings();
 for(const old of before){if(old.id==='private')continue;if(spaces.some(s=>s.id===old.id)){if(profileOf(spaces,old.id)!==(old.profile||''))reopenSpace(old.id);continue;}
  const next=fallbackSpace(spaces),moved=tabs.filter(t=>inSpace(t,old.id)),reopen=profileOf(spaces,next)!==(old.profile||'');for(const t of moved){if(reopen&&t.view){if(t.view.webContents&&!t.view.webContents.isDestroyed())t.url=t.view.webContents.getURL()||t.url;dispose(t);}t.space=next;}
  delete selectedInSpace[old.id];if(space===old.id)action('space',next).catch(()=>{});if(moved.length)persist();}
 for(const id of erased)eraseProfile(id).catch(()=>{});setupMenu();emit();}
async function eraseProfile(id){const part=profilesLib.partitionFor(id,{main:browserPartition,smoke}),ses=session.fromPartition(part);profileSessions.delete(part);
 await ses.clearStorageData().catch(()=>{});await ses.clearCache().catch(()=>{});await ses.clearAuthCache().catch(()=>{});}
function reopenSpace(spaceId){for(const t of tabs)if(inSpace(t,spaceId)&&t.view&&t.space!=='private'){if(t.view.webContents&&!t.view.webContents.isDestroyed())t.url=t.view.webContents.getURL()||t.url;dispose(t);}
 const active=tabs.find(t=>t.id===activeId);if(active&&inSpace(active,spaceId))selectTab(active.id);persist();}
// Peek (0.32, peek.cjs): a link to another site clicked in a pinned tab or favorite opens over the page instead of
// taking the tab away from its site. The click is reported by page-preload.cjs, so redirects and scripts never peek.
const siteOf=url=>{try{return require('./autofill.cjs').siteKey(new URL(url).hostname);}catch{return '';}};
function peekLink(t,url){const click=t.linkClick;if(!peek||!(t.pinned||t.favoriteId)||!click||click.url!==url||Date.now()-click.at>2000||!/^https?:/.test(url))return false;if(siteOf(url)===siteOf(t.view?.webContents.getURL()||t.url))return false;t.linkClick=null;return peek.open(url,t.space);}
// A link clicked on a page of another site, for a site that belongs to another space. Redirects and scripts stay put, so
// signing in through another site never jumps away.
function leavesHome(t,url){const click=t.linkClick;return !!click&&click.url===url&&Date.now()-click.at<2000&&siteOf(url)!==siteOf(t.url)&&!!homeOf(url,t.space);}
function makeTab(url = '', activate = true,tabSpace=space) {
  const t = {id:nextId++, space:tabSpace,pinned:false,navigationVersion:0,url, title:url ? new URL(url).hostname : 'New tab', view:null,lastUsed:Date.now(),keepAwake:false,audible:false,loading:false,dirty:false,error:''};
  tabs.push(t); if (activate){selectTab(t.id);essentials.shown();} else emit(); return t;
}
// Only in the dark: light pages start white as before.
const blankPage=()=>nativeTheme.shouldUseDarkColors?designTheme?.dark?.canvas||'#17191e':'';
const arrival=require('./arrival.cjs').createArrival({layout:()=>layout(),emit:()=>emit(),active:()=>activeId,color:blankPage});
function attach(t) {
  if (t.view || !t.url) return;
  const isPrivate=t.space==='private',kept=isPrivate&&privateKeep.keeps(t.url);t.kept=kept;
  const view = new WebContentsView({webPreferences:pageWebPreferences(isPrivate,kept,t.space)});
  view.setBorderRadius(corners.page);t.view = view;t.crashed=false;arrival.watch(t,view);win.contentView.addChildView(view); layout();
  const wc = view.webContents;blocker?.attach(wc,isPrivate);if(!isPrivate){if(mainProfileTab(t)&&extensionApi){extensionApi.addTab(wc,win);view.inExtensions=true;}devices?.attachBluetooth(wc);}wc.setZoomFactor(settings.pageZoom);applyPinch(wc);
  if(isPrivate)wc.setWebRTCIPHandlingPolicy('disable_non_proxied_udp');else if(settings.privacyEverywhere)wc.setWebRTCIPHandlingPolicy('default_public_interface_only');
  // Kept on the view, so a tab that comes back from a Lens window gets it again.
  wc.setWindowOpenHandler(view._prismOpen=essentials.opener(t,wc,({url,disposition}) => {if(disposition==='new-window'&&(/^https?:\/\//i.test(url)||url==='about:blank'||url===''))return {action:'allow',overrideBrowserWindowOptions:{autoHideMenuBar:true,backgroundColor:'#ffffff',fullscreenable:false,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true,allowRunningInsecureContent:false}}};if(disposition!=='background-tab'&&peekLink(t,url))return {action:'deny'};if (/^https?:\/\//i.test(url)){if(disposition==='background-tab'){const to=homeOf(url,t.space);if(to&&siteOf(url)!==siteOf(t.url)){makeTab(url,false,to);persist();feedback('note',{message:menuLabel('Opened in {space}').replace('{space}',menuLabel(settings.spaces.find(s=>s.id===to)?.name||''))});}else openInBackground(url,t);}else openPage(url,t.space);} else openExternalLink(wc,url,isPrivate); return {action:'deny'};}));
  wc.on('did-create-window',child=>guardPopup(child,t));essentials.attach(t,view,wc);
  wc.on('enter-html-full-screen',()=>{if(t.lens)return;if(!allowFullscreen(wc)){wc.executeJavaScript('document.exitFullscreen()').catch(()=>{});return;}autofill?.dismiss();htmlFullscreen=wc;layout();});
  wc.on('leave-html-full-screen',()=>{if(htmlFullscreen===wc){htmlFullscreen=null;layout();}});
  // Prism's own pages (Discover, Moving from Arc, release notes) link to each other and to prism-notes://do/<command>;
  // those links stay inside Prism instead of being handed to macOS as an unknown app link.
  wc.on('will-navigate', (event,url) => {if(require('./release-notes.cjs').button(wc,event,url))return;if(ownPageLink(wc,url))return;if (!allowedTabURL(url)) {event.preventDefault();openExternalLink(wc,url,isPrivate);}else if(peekLink(t,url))event.preventDefault();else if(leavesHome(t,url)){event.preventDefault();openPage(url,t.space);}else if(crossesKept(t,url,kept)){event.preventDefault();moveKept(t,url);}});
  wc.on('will-redirect', (event,url,_inPlace,main) => {if (!allowedTabURL(url)) {event.preventDefault();if(main)openExternalLink(wc,url,isPrivate);}else if(main&&crossesKept(t,url,kept)){event.preventDefault();moveKept(t,url);}});
  wc.on('focus',()=>{if(split?.ids.includes(t.id)&&t.id!==activeId)selectTab(t.id);});
  // Force click (0.47): the link under the pointer arms the native deep-press hook; see forceClickLens().
  wc.on('update-target-url',(_e,url)=>{if(t.id!==activeId&&!split?.ids.includes(t.id))return;hoverLink={url:/^https?:\/\//i.test(url||'')?url:'',space:t.space,tab:t.id};armForceClick();});
  wc.on('context-menu',(_event,params)=>{if(t.view!==view||t.id!==activeId)return;const items=pageMenu({wc,params,searchEngine:settings.searchEngine,clipboard,pageTools:{screenshot:full=>action('screenshot',{full}),note:isPrivate?null:()=>pageNoteOpen(),hasNote:!isPrivate&&pageNotes().has(t.url||'')},song:songTab(t)?()=>saveSong(t):null,tempo:!isPrivate&&(t.audible||wc.isCurrentlyAudible())?()=>findTempo({tabId:t.id}):null,viewSource:/^https?:/i.test(t.url||'')&&!t.failed?()=>action('view-source'):null,inspect:()=>inspector.open(wc,params),pip:()=>pictureInPicture(t,params.frame),peek:link=>peek?.open(link,t.space),translate:isPrivate?null:()=>action('page-ai-open-selection'),translatePage:t.translation&&!t.translation.never&&t.translation.status!=='supported'?{label:t.translation.state==='offer'?menuLabel('Translate to {language}').replace('{language}',t.translation.targetName):menuLabel('Show Original'),click:()=>action('translate-toggle')}:null,openTab:(url,activate=true)=>activate?makeTab(url,true,t.space):openInBackground(url,t),bookmark:isPrivate?null:()=>{if(t.id===activeId)action('bookmark-current');},readLater:isPrivate?null:page=>action('reading-add',page||t.id),passwords:isPrivate&&!settings.privatePasswords?null:{accounts:()=>passwords?.accountsFor(t)||[],fill:pick=>{if(!win.isDestroyed())win.webContents.executeJavaScript(`act('fill-password',${JSON.stringify(pick)})`).catch(()=>{});},open:()=>win.webContents.send('open-panel','passwords')},autofill:isPrivate?null:(()=>{const frame=params.frame,url=wc.getURL(),version=t.navigationVersion;return {cards:()=>{try{return wallet.list().map(c=>({id:c.id,label:cardLabel(c),sublabel:c.name+' · '+String(c.month).padStart(2,'0')+'/'+String(c.year).slice(-2),expired:c.expired}));}catch{return [];}},contacts:()=>{try{return wallet.addresses().slice(0,12);}catch{return [];}},fillCard:id=>fillCard(t,frame,id,{url,version}).then(notifyFill).catch(()=>{}),fillContact:id=>fillContact(t,frame,id).then(notifyFill).catch(()=>{}),myCard:process.platform==='darwin'&&!(()=>{try{return wallet.addresses().some(a=>a.source==='Contacts');}catch{return true;}})()?()=>addMyCard().then(notifyFill):null,open:()=>win.webContents.send('open-panel','autofill')};})(),board:isPrivate||!moodboard?null:boardMenu(t,wc,params),extensions:isPrivate?[]:extensionApi?.getContextMenuItems(wc,params)||[],videoFrame:extras?.frameMenu(t,params)||null,watch:extras?.watchMenu(t)||null,design:designTools?.pageMenu(t,params)||null});Menu.buildFromTemplate(localizedMenu(items)).popup({window:win});});
  // Only a title that changed, on a tab of the space on screen, is sent to the window (0.40); tickers in other spaces and
  // repeated titles used to re-send the whole state.
  // Events of a view this tab no longer has (it slept, or was opened again) are not about the page it shows now.
  const mine=()=>t.view===view;
  wc.on('page-title-updated', (_e,title) => {if(!mine())return;const changed=t.title!==title;t.title=title;if(t.id===activeId)spectrum.presence(t.url,quiet(t.space),title);if(!isPrivate&&!settings.privacyEverywhere){const row=library.history.find(x=>x.url===cleanURL(wc.getURL()));if(row){row.title=String(title).slice(0,500);saveLibrary();}}if(changed&&inSpace(t,space))emitLazy();});
  wc.on('did-start-loading', () => {if(!mine())return;const changed=!t.loading||!!t.error||!!t.failed;t.loading=true; t.error='';t.failed=null; if(changed)emit();});
  wc.on('did-start-navigation',(_event,_url,inPlace,main)=>{if(!mine())return;if(main&&!inPlace&&crossesKept(t,_url,kept)){wc.stop();moveKept(t,_url);return;}if(main){if(t.id===activeId){pageAssistant?.cancel();if(toolWindows?.section()==='page-assistant')toolWindows.closeAll();}if(htmlFullscreen===wc)exitPageFullscreen();if(t.id===activeId){passwords?.cancelPicker();autofill?.dismiss();}if(!inPlace)t.navigationVersion++;}});
  wc.on('did-frame-finish-load',(_event,isMain,processId,routingId)=>{if(!isMain&&swipeEnabled())try{require('electron').webFrameMain.fromId(processId,routingId)?.executeJavaScript(swipeForwarder).catch(()=>{});}catch{}});
  wc.once('did-finish-load',()=>bootMark('first-tab-load'));
  wc.on('did-stop-loading', () => {if(!mine())return;const changed=t.loading;t.loading=false; if(changed)emit();if(t.id===activeId)pictureSoon(t);if(!isPrivate&&!power.saving&&t.id===activeId&&library.bookmarks.some(b=>b.favorite&&b.url===t.url))services?.thumbnail(t);});
  // Every tab shows its site's icon (0.63), not only bookmarked sites; Private keeps none.
  wc.on('did-change-theme-color',(_e,color)=>{if(!mine())return;const c=/^#[0-9a-f]{6}$/i.test(String(color||''))?String(color).toLowerCase():null;if(t.themeColor===c)return;t.themeColor=c;if(t.id===activeId)emitLazy();});
  wc.on('page-favicon-updated',(_event,urls)=>{if(!isPrivate&&/^https?:/.test(t.url)&&urls[0])services?.favicon(t.url,urls[0]);});
  wc.on('dom-ready', () => {applyPinch(wc);if(!isPrivate)wc.executeJavaScript(require('./media.cjs').TRACK).catch(()=>{});if(!isPrivate)siteControls?.apply(wc).catch(()=>{});wc.executeJavaScriptInIsolatedWorld(999,[{code:tracker}]).catch(()=>{});});
  const navigated = (_event,_url,main=true) => {if(!main||!mine())return;// A new page leaves Reader (0.45); an in-page change only when it moves to another path (a single-page site's next article).
    {let moved=_event===undefined;if(!moved)try{moved=new URL(wc.getURL()).pathname!==new URL(t.url||wc.getURL()).pathname;}catch{}if(moved){reader?.close(t.id);t.readerable=false;readerProbe(t);}}t.url=wc.getURL();t.dirty=false;captureNavigation(t);if(t.id===activeId)spectrum.presence(t.url,quiet(t.space));if(!isPrivate&&!settings.privacyEverywhere){library.history=visit(library.history,t);saveLibrary();userMemory?.visit(t.url);}if(t.id===activeId)closeFind(false);if(!isPrivate&&googleSignin.isRejected(t.url))offerGoogleSignin(t);emit();persist();};
  wc.on('did-frame-navigate',(_event,url)=>{if(!isPrivate&&appleSignin.isSignInFrame(url))offerAppleSignin(t);});
  extras?.guard(wc,t);wc.on('did-navigate',()=>{if(!mine())return;if(!isPrivate)extras?.seen(wc.getURL());translator?.reset(t);navigated();});wc.on('did-finish-load',()=>{if(!mine())return;readerProbe(t);translator?.loaded(t);}); wc.on('did-navigate-in-page', navigated);
  wc.on('found-in-page',(_event,result)=>{if(t.id===activeId&&find.open&&result.requestId===find.requestId){find.matches=result.matches;find.active=result.activeMatchOrdinal;findWindow?.update(find);emit();}});
  wc.on('media-started-playing', () => {if(!mine())return;t.audible=true; emit();media?.update(t);});
  wc.on('media-paused', () => {if(!mine())return;t.audible=wc.isCurrentlyAudible(); emit();media?.update(t);});
  wc.on('did-fail-load', (_e,code,description,url,main) => {if(main&&mine())pageFailed(t,wc,code,description,url);});
  wc.on('did-navigate',(_e,url)=>webPrivacy?.loaded(wc.id,url));
  wc.on('unresponsive',()=>{if(mine())t.hung=true;});wc.on('responsive',()=>{if(mine())t.hung=false;});
  // A page whose process ended: the window shows a calm page with Try Again in its place (start-page.js).
  wc.on('render-process-gone', (_e,details) => {if(t.lens)return;if(t.view!==view)return;console.error('Page stopped: '+details.reason);t.crashed=details.reason!=='clean-exit';t.error='';dispose(t); emit();});
  wc.on('before-input-event', (event,input) => {
    if(t.lens)return;
    if(layoutKey(event,input))return;
    if(f6(input)){event.preventDefault();focusChrome(input.shift);return;}
    if(!settings.shortcuts?.['copy-link']&&input.type==='keyDown'&&(input.meta||input.control)&&input.shift&&input.key.toLowerCase()==='c'){event.preventDefault();action('copy-page-url');return;}
    if(!isPrivate&&extensionShortcut(input)){event.preventDefault();return;}
    if(input.type==='keyDown'&&(input.meta||input.control)){const hit=shortcutKeys.match(settings.shortcuts,input,Object.keys(PAGE_KEYS),isMac);if(hit){event.preventDefault();usedCommand(hit);PAGE_KEYS[hit]();}else if(tabKey(input))event.preventDefault();}
  });
  if(isPrivate){const network=privateNetwork;(kept?keptReady():network.ensureStarted()).then(()=>{if(t.view!==view||wc.isDestroyed())return;const post=t.pendingPost;delete t.pendingPost;return post?wc.loadURL(post.url,{postData:[{type:'rawData',bytes:post.body}],extraHeaders:'Content-Type: '+post.type}):wc.loadURL(t.url);}).catch(error=>{if(t.view===view&&!netError(error)){t.error=error.message;emit();}});}else loadNormal(t,view);
}
async function loadNormal(t,view){
 const wc=view.webContents,saved=t.recovery,nav=navigationRecord(saved?.navigation,recoveryURL(t.url),t.title);t.restoring=true;
 try{const post=t.pendingPost;delete t.pendingPost;if(post)await wc.loadURL(post.url,{postData:[{type:'rawData',bytes:post.body}],extraHeaders:'Content-Type: '+post.type});else if(saved?.navigation&&nav)await wc.navigationHistory.restore(nav);else await wc.loadURL(t.url);if(t.view!==view||wc.isDestroyed())return;const scroll=scrollRecord(saved?.scroll,recoveryURL(wc.getURL()));if(scroll)await wc.executeJavaScriptInIsolatedWorld(999,[{code:`scrollTo(${scroll.x},${scroll.y})`}]);}
 catch(error){if(t.view===view&&!wc.isDestroyed()&&!netError(error))t.error=error.message;}
 finally{if(t.view===view&&view.webContents&&!wc.isDestroyed()){t.restoring=false;captureNavigation(t);persist();emit();}}
}
// A tab closes the way a browser closes it, running the page's beforeunload and unload handlers. Discord keeps its
// sign-in only in memory while it is open and writes it back to local storage on beforeunload, so a plain close (sleep,
// closing the tab) signed it out every time. A page that asks to stay is not asked: sleep already skips unsaved input.
function closePage(wc){if(!wc||wc.isDestroyed())return Promise.resolve();wc._prismClosing=true;return new Promise(resolve=>{wc.once('destroyed',resolve);wc.on('will-prevent-unload',event=>event.preventDefault());
 try{wc.close({waitForBeforeUnload:true});}catch{wc.close();}setTimeout(()=>{if(!wc.isDestroyed())wc.close();resolve();},2000).unref?.();});}
// Quitting closes every page at once, so the same handlers get a beforeunload of their own first.
function beforeQuit(){return Promise.all([...tabs,...pulledTabs].filter(t=>t.view&&!t.view.webContents.isDestroyed()).map(t=>t.view.webContents.executeJavaScript("dispatchEvent(new Event('beforeunload'));0",true).catch(()=>{})));}
function dispose(t) {
  if(inspector?.owner()===t.view?.webContents)inspector.close();
  if(htmlFullscreen===t.view?.webContents)exitPageFullscreen();
  if(t.id===activeId)autofill?.dismiss();
  captureNavigation(t);if(t.id===activeId)passwords?.cancelPicker();
  const view=t.view; if (!view) return;media?.forget(t.id);
  t.view=null; t.loading=false; t.audible=false;arrival.forget(t);
  win?.contentView.removeChildView(view);
  if (!view.webContents.isDestroyed()) {if(t.space!=='private'){sidePanels?.forgetTab(view.webContents.id);if(view.inExtensions)extensionApi?.removeTab(view.webContents);}if(t.hung){t.hung=false;try{view.webContents.forcefullyCrashRenderer();}catch{}view.webContents.close();}else closePage(view.webContents);}
}
// Smart group names (0.70): a new group of tabs from different sites gets a name from what they share, from Apple
// Intelligence on this Mac, unless it was renamed meanwhile. Same-site groups keep the site's name.
function nameGroup(group){if(!settings.smartGroupNames||!ai||ai.provider()!=='local'||space==='private')return;const members=()=>tabs.filter(x=>x.group===group);const first=members();if(first.length<2)return;
 const hosts=new Set(first.map(x=>{try{return new URL(x.url).hostname.replace(/^www\./,'');}catch{return '';}}));if(hosts.size<2)return;const was=first[0].groupName;
 // Only a name Prism made from a site (or an earlier smart name) is replaced, never one the person typed.
 if(!first.some(x=>require('./tab-groups.cjs').siteName(x.url)===was)&&!first[0].smartName)return;const ticket=++groupNaming;
 ai.groupName(first.map(x=>({title:x.customTitle||x.title,url:x.url}))).then(name=>{const now=members();if(ticket!==groupNaming||!now.length||now[0].groupName!==was)return;require('./tab-groups.cjs').rename(now,group,name);for(const x of now)x.smartName=true;persist();emit();}).catch(()=>{});}
function selectTab(id) {
  if(id!==activeId){savePrompt?.close('tab');inspector?.close();peek?.close();if(split){const target=tabs.find(t=>t.id===id);if(!target?.url||!inSpace(target,space))split=null;else if(!split.ids.includes(id)){split.ids[Math.max(0,split.ids.indexOf(activeId))]=id;}}gmailGeneration++;toolWindows?.closeAll();if(htmlFullscreen)exitPageFullscreen();}
  autofill?.dismiss();
  const t=tabs.find(t=>t.id===id); if (!t||spaceLocked(t.space)) return;
  const old=tabs.find(t=>t.id===activeId); if (old){old.lastUsed=Date.now();captureScroll(old);}
  // Picture in picture (0.32): leaving a tab whose video is playing floats the video; coming back to it returns it.
  if(t.pip)pip?.end('return');else if(old&&old.id!==id&&settings.autoPip&&old.view&&old.audible&&!old.pip&&!split?.ids.includes(old.id))pip?.enter(old,{auto:true});
  if(id!==activeId){closeFind(false);passwords?.closeManager();}
  arrival.leave(t.id);t.parked=false;{const now=Date.now();t.returns=[...(t.returns||[]).filter(x=>now-x<3600000),now].slice(-12);}space=t.space||'personal';tabSelection.select(t.id);selectedInSpace[space]=id;activeId=id; t.lastUsed=Date.now(); attach(t);translator?.selected(t); if(t.view?.inExtensions)extensionApi?.selectTab(t.view.webContents);sidePanels?.sync();layout(); emit(); persist();queueFavoriteThumbnail(t);pictureSoon(t);spectrum.presence(t.url,quiet(t.space),t.title);
}
// How long a tab may sit unused before the idle timer puts it to sleep (0.33.2). Pinned tabs, favorites and tabs you
// keep coming back to (three times in the last hour) get four times the setting and at least 20 minutes, so the tabs
// you live in are not reloaded every time you return to them. Real memory pressure can still put any of them to sleep.
function returnsOften(t,now=Date.now()){return (t.returns||[]).filter(x=>now-x<3600000).length>=3;}
function idleLimit(t){const base=power.saving?Math.max(60000,settings.sleepMinutes*30000):settings.sleepMinutes*60000;return t.pinned||t.favoriteId||returnsOften(t)?Math.max(base*4,20*60000):base;}
async function sleepTab(t, manual=false) {
  if (!t?.view||t.pip||t.id===activeId||split?.ids.includes(t.id)||t.keepAwake||t.loading||t.audible||t.agentUntil>Date.now()) return false;
  if(!manual&&Date.now()-t.lastUsed<idleLimit(t))return false;
  const view=t.view,wc=view.webContents,version=t.navigationVersion;
  try {const state=await pageState(wc); if(!state||state.pip)return false;t.dirty=state.dirty;t.frames=state.frames&&await within(framesHoldState(wc.mainFrame),1500,true);t.capturing=wc.isBeingCaptured(); t.audible=state.media || wc.isCurrentlyAudible();} catch {return false;}
  if(t.view!==view||wc.isDestroyed()||t.navigationVersion!==version)return false;
  if (!manual && Date.now()-t.lastUsed<idleLimit(t))return false;
  if(split?.ids.includes(t.id))return false;
  if (!canSleep(t, activeId, Date.now(), true)) return false;
  await captureScroll(t);if(t.view!==view||wc.isDestroyed()||t.id===activeId||split?.ids.includes(t.id)||t.navigationVersion!==version||t.keepAwake||t.pip||t.loading||wc.isCurrentlyAudible()||wc.isBeingCaptured())return false;dispose(t);persist();emit();return true;
}
// Never sleep this tab (0.48): a kept-awake tab is skipped by the idle timer, the awake budget, memory pressure, power
// saving and Tidy. Turning it on wakes the tab if it was asleep, and kept-awake tabs wake again after a restart, one by one.
function wakeKeptAwake(t){if(!t||t.view||!t.url||t.parked||quitting||!win||win.isDestroyed())return;warming=t;try{attach(t);}finally{warming=null;}const front=tabs.find(x=>x.id===activeId);if(front?.view?.inExtensions)extensionApi?.selectTab(front.view.webContents);}
function toggleKeepAwake(t){if(!t?.url)return null;t.keepAwake=!t.keepAwake;if(t.keepAwake&&t.id!==activeId)wakeKeptAwake(t);persist();emit();feedback(t.keepAwake?'never-sleep':'may-sleep');return t.keepAwake;}
const {archiveCandidates,addToArchive,normalizeArchive}=require('./archive.cjs');
function archiveIdle(){const idle=archiveCandidates(tabs,{activeId,split:split?.ids,after:settings.archiveAfter});if(!idle.length)return;library.archive=addToArchive(library.archive,idle);for(const t of idle){tabSelection.remove(t.id);tabs.splice(tabs.indexOf(t),1);}saveLibrary();persist();emit();}
function archiveAction(name,value){
 if(space==='private')return {error:'Private does not keep an archive.'};const list=library.archive||[];
 if(name==='archive-list')return list.filter(e=>e.space===space).slice(0,150);
 if(name==='archive-clear'){library.archive=list.filter(e=>e.space!==space);saveLibrary();emit();return;}
 const entry=list.find(e=>e.id===value&&e.space===space);if(!entry)return;library.archive=list.filter(e=>e!==entry);saveLibrary();
 if(name==='archive-restore'){const t=makeTab(entry.url,false,validSpace(settings.spaces,entry.space)?entry.space:space);t.title=entry.title;selectTab(t.id);}
 emit();
}
// Reading List (0.70, reading-list.cjs, "Sonra oku"): one list for every space, never in Private.
const readingList=require('./reading-list.cjs');
async function readingAdd(target){
 if(space==='private'||target?.space==='private')return {error:'Private does not keep a Reading List.'};
 if(!readingList.webURL(target?.url))return {error:'Only web pages can be added to the Reading List.'};
 let info={};const wc=target.view?.webContents;
 // Only the tab you are looking at is asked for a summary (hidden views can stall executeJavaScript on the Mac).
 if(wc&&!wc.isDestroyed()&&target.id===activeId&&wc.getURL()===target.url){try{info=await Promise.race([wc.executeJavaScriptInIsolatedWorld(999,[{code:readingList.pageInfoScript}]),new Promise(r=>setTimeout(()=>r({}),1500))])||{};}catch{}}
 const r=readingList.addToReadingList(library.readingList,{url:target.url,title:target.customTitle||target.title||info.title,excerpt:info.excerpt,minutes:info.minutes});
 library.readingList=r.list;saveLibrary();emit();feedback(r.existed?'reading-again':'reading-added');return {added:r.added.id};
}
function readingAction(name,value){
 if(space==='private')return {error:'Private does not keep a Reading List.'};
 if(name==='reading-add')return readingAdd(value&&typeof value==='object'?{url:value.url,title:value.title}:tabs.find(t=>t.id===(value||activeId)));
 if(name==='reading-list')return readingList.readingView(library.readingList);
 if(name==='reading-clear-read'){library.readingList=readingList.clearRead(library.readingList);saveLibrary();emit();return;}
 const id=typeof value==='object'?value?.id:value,item=(library.readingList||[]).find(e=>e.id===id);if(!item)return;
 if(name==='reading-remove')library.readingList=readingList.removeFromReadingList(library.readingList,id);
 else if(name==='reading-mark')library.readingList=readingList.setRead(library.readingList,id,value?.read!==false);
 else if(name==='reading-open'){library.readingList=readingList.setRead(library.readingList,id,true);const tab=makeTab(item.url,false,space);tab.title=item.title;if(!value?.background)selectTab(tab.id);else feedback('background-tab');}
 else return;
 saveLibrary();emit();
}
// Save song as MP3 (0.64, song-download.cjs): the song on a YouTube or SoundCloud tab goes to Downloads, listed there
// like any download (Private tabs in Private's list). Started from Beam, the page menu or File.
let songDownloader=null;
// 0.1 Beta: the debugger lets an extension read and change a page completely. Chrome shows an infobar; Prism marks the tab
// (tab.debuggedBy, Stop item in its right-click menu) and says so once per extension per session in a notification.
const debuggerNoticed=new Set();
function debuggerChanged({tabId,extensionId,attached}){const t=tabs.find(x=>x.view?.webContents&&!x.view.webContents.isDestroyed()&&x.view.webContents.id===tabId);
 if(attached){const name=String(services?.extensionRows?.().find(e=>e.id===extensionId)?.name||'An extension').slice(0,60);if(t)t.debuggedBy=name;
  if(!debuggerNoticed.has(extensionId)){debuggerNoticed.add(extensionId);try{const {Notification}=require('electron');if(Notification.isSupported())new Notification({title:name+' is controlling a tab',body:'It can read and change that page. To stop it, right-click the tab and choose Stop.',silent:true}).show();}catch{}}}
 else if(t)delete t.debuggedBy;
 if(t)emit();}
function songs(){return songDownloader||=require('./song-download.cjs').createSongDownloader({dir:path.join(app.getPath('userData'),'tools'),fetch:(url,options)=>require('electron').net.fetch(url,options),
 folder:()=>settings.downloadDirectory||app.getPath('downloads'),track:o=>(o.privateMode?privateServices:services).external(o),notify:message=>feedback('note',{message})});}
function songTab(t){return !!settings.saveMedia&&!!t?.view&&!t.view.webContents.isDestroyed()&&require('./song-download.cjs').supports(t.view.webContents.getURL());}
function saveSong(t=tabs.find(x=>x.id===activeId)){if(!songTab(t)){feedback('note',{message:'There is no song on this page.'});return;}const wc=t.view.webContents,privateMode=t.space==='private'&&!!privateServices;
 songs().start({url:wc.getURL(),title:wc.getTitle(),session:wc.session,playing:()=>wc.executeJavaScript(require('./song-download.cjs').PLAYING,true)},{privateMode}).catch(error=>{console.error('save song',error);feedback('note',{message:'Couldn’t save the song: '+String(error?.message||error).slice(0,160)});});}
const audioFetch=(ses,referer)=>async(u,o={})=>{try{return await ses.fetch(u,{...o,headers:{Referer:referer}});}catch(e){if(o.signal?.aborted)throw e;return ses.fetch(u,o);}};
// Try again in the Downloads list: the same thing the same way, so a video stays a video.
function saveAgain(d,ses,privateMode=false){const {kind='audio',any=false,direct}=d.again||{};
 return songs().start({url:d.url,title:d.pageTitle||String(d.name||'').replace(/\.(mp3|mp4)$/i,''),session:ses,...(direct?.url?{direct:{...direct,fetch:audioFetch(ses,direct.page||direct.url)}}:{})},{kind,any,privateMode});}
// Download video or MP3 (0.65, ⇧⌘M): on a page with a video (YouTube, X, Vimeo, Instagram…) Prism asks whether to
// save the video (MP4, best quality) or only its sound as an MP3. SoundCloud pages stay MP3 without asking. A plain
// video file is downloaded as it is; everything else goes through yt-dlp (song-download.cjs).
async function downloadMedia(t=tabs.find(x=>x.id===activeId)){
 if(!settings.saveMedia){feedback('note',{message:'Turn on Save video and music in Settings → Downloads.'});return;}
 const none=()=>feedback('note',{message:menuLabel('No video or song found here. If the page plays music, start it, then press ⇧⌘M again.')});
 if(!t?.view||t.view.webContents.isDestroyed())return none();
 const wc=t.view.webContents,S=require('./song-download.cjs'),url=wc.getURL(),song=S.songURL(url);
 if(song?.site==='soundcloud'||(!song&&S.supports(url)))return saveSong(t);
 const video=/^https?:/i.test(url)?await wc.executeJavaScript(S.VIDEO_PROBE,true).catch(()=>null):null;
 if(!song&&!video){// A page that plays a plain audio file (untitled.stream, podcasts…): MP3 straight away, no question.
  const audio=/^https?:/i.test(url)?await wc.executeJavaScript(S.AUDIO_PROBE,true).catch(()=>null):null;if(!audio?.src)return none();
  const ses=wc.session,get=audioFetch(ses,/^https?:/i.test(audio.page||'')?audio.page:url);
  songs().start({url,title:wc.getTitle(),session:ses,direct:{url:audio.src,title:audio.title,artist:audio.artist,album:audio.album,cover:audio.cover,page:audio.page,fetch:get}},{privateMode:t.space==='private'&&!!privateServices}).catch(error=>{console.error('save audio',error);feedback('note',{message:menuLabel('Couldn’t save the song.')+' '+String(error?.message||error).slice(0,160)});});return;}
 const {response}=await dialog.showMessageBox(win,{type:'question',message:menuLabel('Download this video?'),detail:menuLabel('Video saves an MP4 in the best quality the site offers. MP3 keeps only the sound.'),buttons:[menuLabel('Video'),menuLabel('MP3'),menuLabel('Cancel')],defaultId:0,cancelId:2});
 if(response===2||wc.isDestroyed())return;
 const privateMode=t.space==='private'&&!!privateServices,kind=response===1?'audio':'video';
 const direct=kind==='video'&&!song&&video?.src&&S.directVideo(video.src);
 if(direct){wc.downloadURL(direct);return;}
 songs().start({url,title:wc.getTitle(),session:wc.session,playing:()=>wc.executeJavaScript(S.PLAYING,true)},{privateMode,kind,any:true}).catch(error=>{console.error('download media',error);feedback('note',{message:menuLabel(kind==='video'?'Couldn’t save the video.':'Couldn’t save the song.')+' '+String(error?.message||error).slice(0,160)});});}
// Save image (0.65, ⇧⌘I since 0.1 Beta, image-pick.cjs): a blue frame follows the picture under the pointer while the page
// scrolls as usual; a click saves the biggest version of that picture to Downloads. Esc, or the same key again, stops.
const imagePicks=new Set();
async function pickImage(t=tabs.find(x=>x.id===activeId)){
 if(!t?.view||t.view.webContents.isDestroyed()||!/^(https?|file):/i.test(t.view.webContents.getURL())){feedback('note',{message:menuLabel('Open a page with pictures first.')});return;}
 const wc=t.view.webContents,P=require('./image-pick.cjs'),run=code=>wc.executeJavaScriptInIsolatedWorld(P.WORLD,[{code}],true);
 if(imagePicks.has(wc.id)){imagePicks.delete(wc.id);if(await run(P.STOP).catch(()=>false))return;}
 imagePicks.add(wc.id);let pick=null;
 const labels={title:menuLabel('Save image'),hint:menuLabel('Click a picture to save its biggest version · Esc to stop'),image:menuLabel('Image')};
 try{pick=await run(`(${P.PICKER})(${JSON.stringify(labels)})`);}catch(error){console.error('pick image',error);}finally{imagePicks.delete(wc.id);}
 if(!pick||pick.stopped||wc.isDestroyed())return;
 const ses=wc.session,referrer=/^https?:/i.test(pick.page||'')?pick.page:wc.getURL();
 const get=async(u,o={})=>{try{return await ses.fetch(u,{...o,headers:{Referer:referrer}});}catch(e){if(o.signal?.aborted)throw e;return ses.fetch(u,o);}};
 const found=await P.best(pick,{fetch:get}).catch(()=>null);
 if(!found||wc.isDestroyed()){feedback('note',{message:menuLabel('Couldn’t save this picture.')});return;}
 try{wc.downloadURL(found.url,{headers:{Referer:referrer}});}catch{wc.downloadURL(found.url);}}
app.once('will-quit',()=>songDownloader?.cancelAll());
// Right-click → Save Image to Board (0.70; boards as collections 0.71). The picture is fetched with the tab's own
// session and the page is read for its credit (credit-scan.cjs) while the menu's tab is still on it; a short note
// says where it went. "Everything Only" keeps it in the library without a board.
const boardName=n=>n==='Untitled'?menuLabel('Untitled'):n||'';
function boardSaved(r){feedback('note',{message:r.board==='library'?menuLabel('Saved to Everything.'):menuLabel(r.existed?'Already on {board}.':'Saved to {board}.').replace('{board}',boardName(r.name))});}
function boardMenu(t,wc,params){const point={x:params.x,y:params.y},page=wc.getURL(),fail=e=>feedback('note',{message:e?.message||'Couldn’t add this.'});
 const saved=boardSaved,named=boardName;
 return {boards:moodboard.menuBoards().map(b=>({...b,name:named(b.name)})),
  save:id=>{feedback('note',{message:menuLabel('Saving…')});moodboard.catchImage({url:params.srcURL,page,wc,point,board:id}).then(saved,fail);},
  link:(url,title)=>moodboard.add({kind:'link',url,title}).then(saved,fail),
  note:text=>moodboard.add({kind:'note',text}).then(saved,fail)};}
// Command bar (0.32, command-bar.cjs, ⌘K; Beam): what it can find and do. Private shows only its own tabs and actions.
// Runs a feature by its menu item id (so it does exactly what the menu does) or else by its Beam action id. Used by
// Discover Prism's Try buttons and by tips. Only ids listed in discover.cjs / TIP_COMMANDS get here.
const TIP_COMMANDS=['make-default','move-app','beam','lens-window','board','save-media','reader','tidy','tempo','pick-color','focus','privacy-report'];
// The three things setup promised (first-things.js): ticked when one is really used, whichever way it was started.
const firstThings=require('./first-things.js');
function usedFeature(key){if(!key||space==='private'||!settings.onboardingComplete||!settings.firstThings.includes(key)||settings.firstDone.includes(key))return;settings.firstDone=[...settings.firstDone,key];saveSettings();emit();}
function usedCommand(id){usedFeature(firstThings.featureFor(id));}
// The days Prism was used on, up to the third: asking to be the default browser waits for it (tips.js).
function countDay(){const d=new Date(),day=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');if(!settings.onboardingComplete||settings.usedDays.length>=3||settings.usedDays.includes(day))return;settings.usedDays=[...settings.usedDays,day];saveSettings();emit();}
function runFeature(id){const item=Menu.getApplicationMenu()?.getMenuItemById(id);if(item&&item.enabled!==false&&typeof item.click==='function'){item.click();return true;}const a=commandActions().find(a=>a.id==='action:'+id);if(a){a.go();return true;}return false;}
function commandActions(){
 const panel=section=>()=>win.webContents.send('open-panel',section),set=(key,value)=>action('set-setting',{key,value}),page=!!tabs.find(t=>t.id===activeId)?.view;
 return [
  ['new-tab','New tab','plus','open blank',()=>action('new')],
  ['reopen','Reopen closed tab','history','undo restore',()=>action('reopen')],
  ['lens-window','New window','expand','quick little small second window lens peek float',()=>action('lens-window')],
  ['board','Board','image','moodboard mood board canvas inspiration collage pano ilham panosu tuval kolaj',()=>moodboard?.open()],
  ['references','References','image','reference archive saved images credits licence artist kaynaklar referans arşivi görseller kredi lisans',()=>moodboard?.open(null,{references:true})],
  ['privacy-report','Privacy Report','shield','privacy report trackers blocked shield gizlilik raporu izleyici',panel('blocking')],
  ['clear-data','Clear Browsing Data…','trash','clear browsing data history cookies cache delete erase tarama verilerini temizle geçmişi sil çerez önbellek',()=>openClearData()],
  ['tidy','Tidy tabs','archive','clean clear old idle sweep archive',()=>action('tidy')],
  ...(space!=='private'&&(library.readingList||[]).length?[['reading-show','Reading List','reader','read later saved articles sonra oku okuma listesi',()=>feedback('reading-show')]]:[]),
  ['tour','Show me around','sparkles','tour guide help tips where welcome',()=>action('tour')],
  ['discover','Discover Prism','sparkles','discover features tips what can prism do only special özellikler keşfet ipucu',()=>action('discover')],
  // The handbook is found through the pyramid in Settings; once found, the Beam knows it too.
  ...(settings.handbookFound?[['handbook','Prism Handbook','reader','handbook manual guide book rules field guide pyramid el kitabı kılavuz rehber kitap kurallar',()=>action('handbook')]]:[]),
  ...(page&&isMac?[['add-to-dock','Add to Dock…','plus','web app install application pwa',()=>action('add-to-dock')]]:[]),
  ...(page?[[ 'reader',reader?.isOn(activeId)?'Hide Reader':'Show Reader','reader','article read clean text',()=>action('reader-toggle')]]:[]),
  ...(page&&settings.saveMedia?[['save-video','Download video or MP3','download','video mp4 mp3 download save indir film klip',()=>downloadMedia()],['save-image','Save image from this page','download','image picture photo download save biggest original görsel resim fotoğraf indir',()=>pickImage()]]:[]),
  ...(space!=='private'?[['focus',focusMode.active()?'End focus':'Start focus','focus','focus odak timer making pomodoro concentrate deep work flow make create odaklan zamanlayıcı',()=>focusAction('focus-toggle')]]:[]),
  ...(space!=='private'&&tempoTab()?[['tempo','Find tempo and key','tempo','bpm tempo key ton tonalite tonalite beat camelot music musician dj song şarkı müzik ritim',()=>findTempo()]]:[]),
  ...(songTab(tabs.find(t=>t.id===activeId))?[['save-song','Save song as MP3','download','mp3 music audio song download save youtube soundcloud indir şarkı müzik',()=>saveSong()]]:[]),
  ...(designTools?.beamActions(page)||[]),
  ['sidebar',settings.sidebarCollapsed?'Show sidebar':'Hide sidebar','sidebar','toggle',()=>set('sidebarCollapsed',!settings.sidebarCollapsed)],
  ['address',settings.addressBar==='sidebar'?'Move address bar above the page':'Move address bar to the sidebar','sidebar','url toolbar location',()=>set('addressBar',settings.addressBar==='sidebar'?'top':'sidebar')],
  ['compact',settings.compactMode?'Turn off Clear view':'Turn on Clear view','expand','focus hide sidebar toolbar',()=>set('compactMode',!settings.compactMode)],
  ...(page?[['pip','Picture in Picture','pip','video float',()=>action('pip')],['video-frame-copy','Copy video frame','copy','still frame picture video capture kare görüntü kopyala',()=>action('video-frame',{how:'copy'})],['video-frame-save','Save video frame','camera','still frame picture video capture grab kare görüntü kaydet',()=>action('video-frame',{how:'save'})],...(space!=='private'?[['page-watch',extras?.watches.find(tabs.find(t=>t.id===activeId)?.url||'').length?'Stop watching this page':'Tell me when this page changes','bell','watch monitor price stock alert notify change track takip fiyat stok değişince haber ver izle',()=>action('page-watch')]]:[]),['copy','Copy page link','copy','url share',()=>action('copy-page-url')],['bookmark','Bookmark this page','star','save favorite',()=>action('bookmark-current')],...(space!=='private'?[['reading-add','Add to Reading List','reader','read later save sonra oku okuma listesi',()=>action('reading-add')]]:[]),['find','Find in page','search','',()=>command('f')],['reload','Reload page','reload','refresh',()=>command('r')]]:[]),
  ['split','Split view','sidebar','side by side two pages',panel('workspace')],
  ['tabs-tidy',ai?.beamName()?'Organize tabs by topic':'Organize tabs by site','sort','tidy group topic organize düzenle grupla',()=>action('tabs-tidy')],
  ...(page&&tabs.find(t=>t.id===activeId)?.translation&&!tabs.find(t=>t.id===activeId).translation.never?[['translate-page',tabs.find(t=>t.id===activeId).translation.state==='offer'?menuLabel('Translate to {language}').replace('{language}',tabs.find(t=>t.id===activeId).translation.targetName):'Show Original','globe','translate language çevir tercüme',()=>action('translate-toggle')]]:[]),
  ...(space!=='private'?[['cleanup','Clean up tabs','brush','close finished old tabs duplicates tidy declutter temizle sekmeleri kapat',()=>action('tabs-cleanup')]]:[]),
  ['sleep','Sleep background tabs','moon','memory free',()=>action('sleep')],
  ...(tabs.find(t=>t.id===activeId)?.url?[['never-sleep',tabs.find(t=>t.id===activeId).keepAwake?'Let this tab sleep':'Never sleep this tab','sun','keep awake protect always on stay',()=>action('protect')]]:[]),
  ...(page?[['screenshot-full','Full-page screenshot','camera','screenshot capture whole page image png ekran görüntüsü tam sayfa',()=>action('screenshot',{full:true})],['screenshot-visible','Screenshot of visible area','camera','screenshot capture image png ekran görüntüsü',()=>action('screenshot',{full:false})]]:[]),
  ...(page&&space!=='private'?[['page-note',tabs.find(t=>t.id===activeId)?.url&&pageNotes().has(tabs.find(t=>t.id===activeId).url)?'Show page note':'Add a note to this page','note','note memo write remember not yaz hatırlatma',()=>pageNoteOpen()]]:[]),
  ...(space!=='private'&&webPanels?webPanels.list().map(p=>['web-panel-'+p.id,(p.open?'Hide ':'Show ')+p.name+' panel','sidebar','web panel side '+p.name.toLowerCase(),()=>action('web-panel',{command:'toggle',id:p.id})]):[]),
  ['history','History','history','',()=>command('y')],
  ['downloads','Downloads','download','files',panel('downloads')],
  ['settings','Settings','settings','preferences',panel('appearance')],
  // Settings pages and browser places (0.35), so Beam reaches anything in a few letters.
  ...[['appearance','Appearance','brush','theme look colour dark light glass accent page light logo'],['design','Customize','brush','design theme wallpaper'],['general','General settings','settings','language address bar search engine default google duckduckgo bing brave ecosia startpage kagi perplexity yandex suggestions start page'],['workspace','Tabs & layout','sidebar','tabs sidebar sleep archive'],['performance','Performance','power','memory speed sleep'],['blocking','Prism Shield','shield','ads trackers blocker privacy'],['passwords','Passwords','key','logins credentials'],['autofill','AutoFill','card','credit cards payment contacts addresses autofill wallet'],['extensions','Extensions','extension','add-ons plugins'],['ai','AI & assistants','sparkles','apple intelligence chatgpt'],['private','Private network','lock','zapret proxy private'],['accessibility','Accessibility','accessibility','text size contrast motion'],['updates','Updates','reload','version chromium'],['profile','Profile','folder','account name'],['imports','Imports','download','arc chrome import bookmarks'],['permissions','Site permissions','lock','camera microphone location']].map(([section,title,icon,keywords])=>['open-'+section,title,icon,'settings '+keywords,panel(section)]),
  ['release-notes','Release notes','history','what’s new changes version',()=>action('release-notes')],
  ['image-search','Search with an image','image','picture photo google lens reverse',()=>action('image-search')],
  ['web-store','Chrome Web Store','extension','extensions add install',()=>action('web-store')],
  ['passwords-app','Open Passwords app','key','apple keychain',()=>action('apple-passwords')],
  ['private-tab','New Private tab','lock','incognito',()=>action('space','private').then(()=>makeTab()).catch(()=>{})],
  ['close-all','Close all tabs','close','clear',()=>action('tabs-close',{mode:'all'})],
  ...[...settings.spaces,{id:'private',name:'Private'}].filter(s=>s.id!==space).map(s=>['space-'+s.id,s.name,'folder','space switch go to '+s.name,()=>action('space',s.id)])
 ].map(([id,title,icon,keywords,go])=>({id:'action:'+id,kind:'action',title,icon,keywords,go}));
}
// Site icons for the rows Beam shows (0.51): looked up after ranking, for nine rows instead of every history entry.
// Beam is loaded ahead of time after launch and when the window comes forward (0.51), not in automated runs unless a
// flow asks for it (PRISM_TEST_PREWARM=1), so tests that count windows keep their numbers.
function beamPrewarm(){if(smoke&&process.env.PRISM_TEST_PREWARM!=='1')return;try{commandBar?.prewarm();}catch{}}
// Settings is loaded ahead too (0.51): on macOS a fresh Settings page spent about 2 s looking up system fonts before
// its first frame, so it is prepared a few seconds after launch and when the window comes forward, then kept.
function settingsPrewarm(){if(smoke&&process.env.PRISM_TEST_PREWARM!=='1')return;try{if(win&&!win.isDestroyed()&&win.isVisible())toolWindows?.prewarm();}catch{}}
// Beam's look (0.70.1): the tab's own colour lights Beam's glass the way it lights the sidebar (Settings → Page light),
// and the space colour tints the selection, so Beam reads as part of the window behind it, never a flat box.
function beamLook(){const t=tabs.find(x=>x.id===activeId),sp=settings.spaces?.find(x=>x.id===space),hex=v=>/^#[0-9a-f]{6}$/i.test(String(v||''))?String(v):'';
 return {pageLight:space==='private'||!t||t.sleeping?'':hex(t.themeColor),pageLightLevel:Number.isFinite(settings.pageLight)?settings.pageLight:.6,spaceColor:space==='private'?'#9275b5':hex(sp?.color)||accent()};}
function commandImages(rows){const images=space==='private'?{}:services?.images()||{};return rows.map(r=>{if(r.image!==undefined||!r.detail||!/^https?:/.test(r.detail))return r;let icon='';try{icon=images[r.detail]?.icon||images[new URL(r.detail).origin]?.icon||'';}catch{}return {...r,image:icon};});}
// Quick conversions in Beam (0.55, convert.cjs): "26,59 kr.", "5'10", "70f", "3pm est". Money is converted to the
// region's currency and dollars with rates cached in exchange-rates.json; they are fetched in the background (no query
// is sent) when a currency row shows and are older than 12 hours, and Beam's rows update in place when they arrive.
let rateStore=null;
function exchangeRates(){if(!rateStore)rateStore=require('./convert.cjs').createRates({file:path.join(app.getPath('userData'),'exchange-rates.json'),snapshot:require('./rates-snapshot.json'),fetch:(url,options)=>require('electron').net.fetch(url,options),changed:()=>commandBar?.refresh()});return rateStore;}
function conversions(q){try{const store=exchangeRates(),rows=require('./convert.cjs').convert(q,{country:app.getLocaleCountryCode?.()||'US',locale:app.getSystemLocale?.()||'en-US',language:settings.language||'en',rates:store.get(),t:k=>translate(settings.language,k)});
 if(rows.some(r=>r.currency)&&(!smoke||process.env.PRISM_TEST_RATES==='1'))store.refresh();return rows;}catch{return [];}}
function commandEntries(query){
 const privateMode=space==='private',q=query.trim(),image=()=>undefined;
 // How often and how lately each page was visited (history), so Beam ranks the sites you use first (0.44).
 const seen=new Map();if(!privateMode)for(const h of library.history)if(!seen.has(h.url))seen.set(h.url,h);const use=url=>{const h=seen.get(url);return h?{visits:Number(h.visits)||1,visitedAt:h.visitedAt}:{};};
 const open=tabs.filter(t=>inSpace(t,space)&&t.url).map(t=>({id:'tab:'+t.id,kind:'tab',title:t.customTitle||t.title||t.url,detail:t.url,image:image(t.url),lastUsed:t.id===activeId?0:t.lastUsed,...use(t.url)}));
 const actions=commandActions().map(({go,...a})=>a);
 // Nothing typed: the tabs you were just in, then pages you recently visited that are not open, then a few actions.
 if(!q){const recentTabs=open.filter(t=>t.lastUsed).sort((a,b)=>b.lastUsed-a.lastUsed).slice(0,4),openURLs=new Set(open.map(t=>t.detail));
  const recent=privateMode?[]:spaceHistory().filter(h=>!openURLs.has(h.url)).slice(0,8-recentTabs.length).map(h=>({id:'history:'+h.url,kind:'history',title:h.title||h.url,detail:h.url,image:image(h.url),hint:'Recently visited'}));
  return [...recentTabs,...recent,...actions.filter(a=>['action:new-tab','action:reopen'].includes(a.id))];}
 const out=[];{const ask=privateMode?null:require('./focus.cjs').parseAsk(q);if(ask){const m=ask.minutes||50;out.push({id:'focus:'+m,kind:'calc',title:translate(settings.language,focusMode.active()?'Focus for {n} more min from now':'Start focus · {n} min').replace('{n}',m),hint:'Start',icon:'focus'});}}
 const sum=require('./command-bar.cjs').calc(q);if(sum!==null)out.push({id:'calc',kind:'calc',title:'= '+sum,detail:sum,hint:'Copy',icon:'copy'});else out.push(...conversions(q).map(({currency,copy,...row})=>row));const url=normalizeAddress(q);if(url&&sum===null){const search=searchEngines.isSearchURL(url);out.push({id:'go',kind:'go',title:search?'Search for “{q}”'.replace('{q}',q.slice(0,80)):url.replace(/^https?:\/\//,''),hint:search?'Search':'Open',icon:search?'search':'external'});}
 {const said=!privateMode&&userMemory&&require('./user-memory.cjs').memoryCommand(q);if(said)out.push({id:'memory:'+said.kind,kind:'calc',boost:400,icon:'sparkles',hint:menuLabel('Memory'),title:said.kind==='remember'?menuLabel('Remember “{text}”').replace('{text}',said.text.slice(0,80)):said.kind==='forget'?menuLabel('Forget “{text}”').replace('{text}',said.text.slice(0,80)):menuLabel('Show what Prism remembers')});}
 {const assistant=!privateMode&&ai?.beamName();if(assistant&&q.length>2)out.push({id:'ai',kind:'ai',...(/\?\s*$/.test(q)||settings.beamReadsTabs!==false&&require('./beam-context.cjs').THIS_PAGE.test(q)?{boost:250}:{}),title:menuLabel(assistant==='Claude'?'Ask Claude':'Ask Apple Intelligence')+' — '+q.slice(0,80),icon:'sparkles',hint:assistant});}
 // Site shortcuts (0.70.2): "yt" → YouTube, "yt lofi" → search YouTube; an open tab on that site is switched to.
 {const hit=require('./beam-sites.cjs').siteFor(q,settings.language);if(hit){const {site,query:words,prefix}=hit,sites=require('./beam-sites.cjs'),tab=!words&&open.find(t=>sites.onSite(t.detail,site));
  out.push({id:'site:'+(words?sites.searchAddress(site,words):site.url),kind:'site',...(prefix?{boost:-60}:{}),title:words?menuLabel('Search {site} for “{q}”').replace('{site}',site.name).replace('{q}',words.slice(0,80)):site.name,detail:site.url,image:image(site.url),hint:tab?'Switch to tab':words?'Search':'Open'});}}
 out.push(...open);
 if(!privateMode){out.push(...library.bookmarks.map(b=>({id:'bookmark:'+b.id,kind:b.favorite?'favorite':'bookmark',title:b.title||b.url,detail:b.url,image:image(b.url),...use(b.url)})));out.push(...(library.archive||[]).filter(e=>e.space===space).map(e=>({id:'archive:'+e.id,kind:'archive',title:e.title,detail:e.url,image:image(e.url)})));out.push(...spaceHistory().map(h=>({id:'history:'+h.url,kind:'history',title:h.title||h.url,detail:h.url,image:image(h.url),visits:Number(h.visits)||1,visitedAt:h.visitedAt})));
  // Tabs open on your other Macs and iPhone (iCloud and phone sync), hinted with the device's name.
  for(const mac of integrations?.remoteTabs()||[])for(const t of mac.tabs)out.push({id:'history:'+t.url,kind:'history',title:t.title||t.url,detail:t.url,image:image(t.url),hint:mac.name});}
 out.push(...actions);return out;
}
// Search suggestions in Beam (0.39) and on the start page (0.1.1): as you type, the search engine's suggestions appear (0.70: from the chosen engine) under the top results, the way Google's
// own search box completes a query. Only the typed text is sent, without cookies. Never in Private, with privacy
// everywhere, or with Settings → Search suggestions off.
const suggestCache=new Map();
const maySuggest=q=>!(space==='private'||settings.privacyEverywhere||settings.searchSuggestions===false||q.length<2||q.length>120||/^[a-z][a-z0-9+.-]*:\/\//i.test(q));
// On the start page an address you type is not a search, so it is not sent.
const startSuggests=q=>{if(!maySuggest(q)||!searchEngines.suggestURL(q,settings.searchEngine,settings.language))return false;const url=normalizeAddress(q);return !!url&&searchEngines.isSearchURL(url);};
async function searchSuggestions(query){const q=String(query||'').trim();
 if(!maySuggest(q))return [];
 const source=searchEngines.suggestURL(q,settings.searchEngine,settings.language);if(!source)return [];
 const key=settings.searchEngine+'\n'+settings.language+'\n'+q.toLowerCase();if(suggestCache.has(key))return suggestCache.get(key);
 try{const res=await require('electron').net.fetch(source,{credentials:'omit',signal:AbortSignal.timeout(2500)});
  if(!res.ok)return [];const data=await res.json();const rows=(Array.isArray(data?.[1])?data[1]:[]).filter(s=>typeof s==='string'&&s.trim()).slice(0,6).map(s=>({id:'suggest:'+s.slice(0,200),kind:'suggest',title:s.slice(0,200),icon:'search',hint:'Search'}));
  suggestCache.set(key,rows);if(suggestCache.size>200)suggestCache.delete(suggestCache.keys().next().value);return rows;}catch{return [];}}
// What you pick after typing something, in Beam or on the start page, comes first the next time.
function beamPicks(){return space==='private'||settings.privacyEverywhere||settings.memoryLearn===false?null:library.beamPicks||null;}
function beamPicked(query,key){if(space==='private'||settings.privacyEverywhere||settings.memoryLearn===false)return;library.beamPicks=require('./command-bar.cjs').remember(library.beamPicks,query,key);saveLibrary();}
function commandRun(id,{query,alt}){usedFeature('beam');
 const [kind,rest]=[id.split(':')[0],id.slice(id.indexOf(':')+1)];
 if(kind==='convert'){const row=conversions(query)[Number(rest)];if(row){clipboard.writeText(row.copy);feedback('copied');}return;}
 if(kind==='focus'){if(space!=='private')focusAction('focus-start',{minutes:Number(rest)||50});return;}
 if(id==='calc'){const sum=require('./command-bar.cjs').calc(query);if(sum!==null){clipboard.writeText(sum);feedback('copied');}return;}
 if(id==='go'){const url=normalizeAddress(query);if(!url)return;if(alt&&tabs.find(t=>t.id===activeId))return action('navigate',query);openPage(url);return;}
 if(kind==='site'&&/^https:\/\//.test(rest)){const sites=require('./beam-sites.cjs'),site=sites.SITES.find(x=>x.url===rest||x.url===rest.replace('.com.tr','.com')),hit=site&&tabs.find(t=>inSpace(t,space)&&t.url&&sites.onSite(t.url,{...site,url:rest}));
  if(hit&&!alt){selectTab(hit.id);return;}if(alt&&tabs.find(t=>t.id===activeId))return action('navigate',rest);openPage(rest);return;}
 if(kind==='tab'){const tabId=Number(rest);if(tabs.some(t=>t.id===tabId&&inSpace(t,space)))selectTab(tabId);return;}
 if(space==='private'&&kind!=='action')return;
 if(kind==='memory'){const said=require('./user-memory.cjs').memoryCommand(query);if(said)feedback('note',{message:memoryAnswer(said)});return;}
 if(kind==='suggest'){const url=normalizeAddress(rest);if(url)openPage(url);return;}
 if(kind==='bookmark')return action('open-bookmark',rest);
 if(kind==='archive')return archiveAction('archive-restore',rest);
 if(kind==='history'&&/^https?:\/\//.test(rest)){openPage(rest);return;}
 if(kind==='action'){usedCommand(rest);return commandActions().find(a=>a.id===id)?.go();}
}
// Over the awake limit, ordinary tabs go to sleep before pinned tabs, favorites and tabs you return to often.
async function enforceAwakeBudget(){if(!settings.maxAwakeTabs)return;const kept=t=>t.pinned||t.favoriteId||returnsOften(t)?1:0;for(const t of budgetCandidates(tabs,activeId).sort((a,b)=>kept(a)-kept(b))){if(quitting||tabs.filter(t=>t.view).length<=settings.maxAwakeTabs)break;await sleepTab(t,true);}}
// One close at a time per tab: a second ⌘W while the first one is still asking would otherwise close its neighbour.
async function closeTab(id){const t=tabs.find(t=>t.id===id);if(!t||t.closing)return;t.closing=true;try{await closeTabNow(t,id);}finally{t.closing=false;}}
async function closeTabNow(t,id) {
  if (t.view) {
    try {
      const dirty=await holdsInput(t.view.webContents);
      if(!dirty&&!await extras?.mayLeave(t))return;
      if (dirty) {const result=await dialog.showMessageBox(win,{type:'question',message:'Close this tab and discard your input?',buttons:['Keep tab','Discard input'],defaultId:0,cancelId:0}); if(result.response!==1)return;}
    } catch {}
  }
  if(t.pip)await within(pip?.end('close'),1500);if(!tabs.includes(t))return;media?.forget(t.id);reader?.close(t.id);
  recentlyClosed.push(t,tabs.indexOf(t));lastCloseAt=Date.now();if(t.pinned)feedback('pinned-removed');if(id===activeId)closeFind(false);
  const paired=!!split?.ids.includes(id);if(paired)split=splitLayout.withoutPage(split,id);tabSelection.remove(id);tabPictures?.forget(id);const index=tabs.indexOf(t); dispose(t); tabs.splice(index,1);
  if(activeId===id)afterActiveClosed();else if(paired)layout();
  emit(); persist();
}
// After the active tab is closed (×, ⌘W, or a pinned tab parked), go back to the tab used just before it in this space.
// Closed pinned tabs are not woken up again, and no blank tab is made: an empty space shows the start page with no tab
// row, and typing an address or opening a favorite there makes the tab.
function afterActiveClosed(){const shown=split?.ids.find(id=>id!==activeId&&tabs.some(t=>t.id===id));if(shown){selectTab(shown);return;}const remaining=tabs.filter(x=>inSpace(x,space)&&!x.parked&&x.id!==activeId);if(remaining.length){selectTab(tabSelection.previous(remaining).id);return;}showEmptySpace();}
function showEmptySpace(){const old=tabs.find(t=>t.id===activeId);if(old){old.lastUsed=Date.now();captureScroll(old);}closeFind(false);activeId=null;delete selectedInSpace[space];toolWindows?.closeAll();sidePanels?.sync();layout();emit();persist();}
// Sorted downloads (0.71, download-folders.cjs): after the name is settled, a file saved straight into the download
// folder moves into a type folder or one of your own folders there. Files saved elsewhere (Save As) stay put.
async function sortDownload(id){if(!settings.sortDownloads||space==='private')return;const record=services?.downloads().find(d=>d.id===id);if(!record||record.state!=='completed'||!record.path||record.folder!==undefined)return;
 const root=settings.downloadDirectory||app.getPath('downloads');if(path.dirname(record.path)!==root)return;const folders=require('./download-folders.cjs');
 const useAI=settings.aiProvider==='local'&&ai&&!ai.snapshot?.()?.unavailable;
 const choice=await folders.chooseFolder({record,directory:root,typeName:k=>folders.folderName(k,settings.language),learned:userMemory?.folderFor(record.site),pick:useAI?info=>ai.fileFolder(info):null});
 if(!choice.folder){record.folder='';return;}
 try{await folders.moveInto(record,root,choice.folder);services.persistDownloads();emit();
  if(!settings.sortDownloadsTold){settings.sortDownloadsTold=true;saveSettings();feedback('note',{message:menuLabel('Saved in {name}. Right-click a download to change where it goes.'),name:choice.folder});}}catch{}}
async function downloadMenu(id){const list=services?.downloads()||[],d=list.find(x=>x.id===id);if(!d||d.state!=='completed'||!d.path||space==='private')return;const root=settings.downloadDirectory||app.getPath('downloads'),folders=require('./download-folders.cjs');
 const own=await folders.ownFolders(root,[]);const inside=path.dirname(d.path)!==root&&path.dirname(path.dirname(d.path))===root;
 const move=async folder=>{try{await folders.moveInto(d,root,folder);if(d.site)userMemory?.filed(d.site,folder);services.persistDownloads();emit();}catch(error){feedback('note',{message:error.message});}};
 Menu.buildFromTemplate([{label:menuLabel('Show in Finder'),click:()=>services.downloadAction('reveal',id)},{type:'separator'},
  ...(inside?[{label:menuLabel('Keep in Downloads'),click:()=>move('')}]:[]),
  {label:menuLabel('Move to Folder'),enabled:own.length>0,submenu:own.filter(f=>f!==d.folder).slice(0,30).map(f=>({label:f,click:()=>move(f)}))},
  {label:menuLabel('New Folder…'),click:async()=>{const r=await dialog.showSaveDialog(win,{title:menuLabel('New Folder…'),defaultPath:path.join(root,menuLabel('New Folder')),buttonLabel:menuLabel('Move'),properties:['createDirectory','showOverwriteConfirmation']});if(r.canceled||!r.filePath)return;if(path.dirname(r.filePath)!==root){feedback('note',{message:menuLabel('Choose a folder inside your download folder.')});return;}const name=require('./download-folders.cjs').safeFolder(path.basename(r.filePath));if(name)await move(name);}},
  {type:'separator'},{label:menuLabel('Sort Downloads into Folders'),type:'checkbox',checked:!!settings.sortDownloads,click:()=>{settings.sortDownloads=!settings.sortDownloads;saveSettings();emit();}}]).popup({window:win});}
// Tab clean-up (0.71, tab-cleanup.cjs): tabs you are probably done with are dimmed in the sidebar and one note offers to
// close them; Undo brings them all back. Asked for (Beam, sidebar menu), or offered once a day past 20 tabs.
async function suggestCleanup({quiet=false}={}){if(space==='private')return {error:'Not in Private.'};const tc=require('./tab-cleanup.cjs'),opts={activeId,space,inSpace};
 const picked=tc.ruleCandidates(tabs,opts);
 if(ai?.beamName()){const more=tc.askable(tabs,picked,opts);if(more.length)try{picked.push(...(await ai.tabsDone(more.map(t=>({id:t.id,title:t.customTitle||t.title,url:t.url,days:(Date.now()-(t.lastUsed||Date.now()))/864e5})))).map(x=>({id:Number(x.id),reason:x.reason})));}catch{}}
 const live=picked.filter(x=>{const t=tabs.find(y=>y.id===x.id);return t&&tc.eligible(t,opts);});
 if(!live.length){cleanup=null;emit();if(!quiet)feedback('note',{message:menuLabel('No tabs to clean up.')});return {count:0};}
 cleanup={space:opts.space,items:live};emit();feedback('offer',{message:live.length===1?menuLabel('1 tab looks finished'):menuLabel('{n} tabs look finished'),count:live.length,button:menuLabel('Close'),action:'tabs-cleanup-close',cancel:'tabs-cleanup-cancel'});return {count:live.length};}
function cleanupSoon(){if(cleanupCheck||space==='private'||settings.tabCleanupOffer===false||smoke&&process.env.PRISM_TEST_CLEANUP!=='1')return;cleanupCheck=setTimeout(()=>{cleanupCheck=null;if(cleanup||space==='private')return;const tc=require('./tab-cleanup.cjs'),count=tabs.filter(t=>t.url&&inSpace(t,space)).length,rules=tc.ruleCandidates(tabs,{activeId,space,inSpace});
 if(tc.shouldOffer({count,candidates:rules.length,lastOffered:settings.tabCleanupOfferedAt||0,min:Number(process.env.PRISM_TEST_CLEANUP_MIN)||20})){settings.tabCleanupOfferedAt=Date.now();saveSettings();suggestCleanup({quiet:true});}},smoke?200:30000);cleanupCheck.unref?.();}
function closeFind(focus=true){if(!find.open)return;const typing=findWindow?.close(),wc=tabs.find(t=>t.id===activeId)?.view?.webContents;if(wc&&!wc.isDestroyed()){wc.stopFindInPage('clearSelection');if(focus){if(typing)win.focus();wc.focus();}}find={open:false,query:'',matches:0,active:0,requestId:0};layout();emit();}
// Quiet confirmations for quick actions; the browser window animates them (feedback-ui.js) and respects Reduce Motion.
// Slow font service check (0.53): when macOS's font server loses its font registrations, every new window and tab
// waits seconds on its first text (seen 2026-11-07 and 2026-11-14: first window 0.4 s -> 4 s), which looks like Prism
// being slow. A healthy launch draws the window in well under a second, so past 2.5 s Prism says what is really wrong.
function fontServiceCheck(){if(smoke&&process.env.PRISM_TEST_FONT_CHECK!=='1')return;const ms=(bootMarks['ready-to-show']||0)-(bootMarks.window||0);const limit=Number(process.env.PRISM_TEST_FONT_LIMIT)||2500;if(process.platform!=='darwin'&&!smoke||!(ms>limit))return;
 console.log('FONT_SLOW '+ms);setTimeout(()=>feedback('note',{message:translate(settings.language,'macOS is slow to load fonts right now, so windows and tabs open slowly. Restarting your Mac fixes it.')}),2500);}
function feedback(kind,detail){if(win&&!win.isDestroyed())win.webContents.send('prism-feedback',{kind,detail});}
// One step of undo for sidebar edits (closing several tabs, deleting folders or pinned bookmarks, organizing tabs).
// Saved passwords are shown or copied only after Touch ID (or an explicit confirmation on Macs without it).
// The isolated test profile skips the prompt because automated tests cannot touch the sensor.
// AutoFill (0.56): cards and contact cards into the frame the person right-clicked or focused. A card is filled only
// after Touch ID, only on HTTPS (the page and every frame above the field), only into frames of the field's own
// origin (a payment provider's split fields share one origin), and only if the page has not moved on meanwhile.
const {fillScript:autofillScript}=require('./autofill-fields.cjs');const {cardLabel}=require('./wallet.cjs');
const httpsOrigin=f=>{try{const u=new URL(f.url);return u.protocol==='https:'?u.origin:null;}catch{return null;}};
function secureChain(frame){for(let f=frame,i=0;f&&i<20;f=f.parent,i++)if(!httpsOrigin(f))return false;return true;}
// The frame the person picked, or the page when none was given. A picked frame that is gone means the page changed:
// nothing is filled rather than falling back to another frame.
function fillTarget(tab,frame){const wc=tab?.view?.webContents;if(!wc||wc.isDestroyed())return null;if(!frame)return wc.mainFrame;try{if(!frame.isDestroyed?.()&&frame.top===wc.mainFrame)return frame;}catch{}return null;}
async function runFill(wc,frames,script,origin){let filled=0,number=false;for(const f of frames){try{if(origin&&(f.isDestroyed?.()||httpsOrigin(f)!==origin||!secureChain(f)))continue;const r=f===wc.mainFrame?await wc.executeJavaScriptInIsolatedWorld(999,[{code:script}]):await f.executeJavaScript(script);filled+=r?.filled||0;number||=!!r?.number;}catch{}}return {filled,number};}
async function fillCard(tab,frame,id,expect={}){
 if(!tab?.view||tab.space==='private'&&!settings.privatePasswords)return {error:'Cards are off in Private.'};
 const wc=tab.view.webContents;frame=fillTarget(tab,frame);if(!frame)return {error:'The page changed. Try again.'};
 const origin=httpsOrigin(frame);if(!origin||!secureChain(frame))return {error:'Cards can only be filled on HTTPS pages.'};
 const entry=wallet.get(id);if(!entry)return {error:'That card is no longer saved.'};
 const url=expect.url??wc.getURL(),version=expect.version??tab.navigationVersion,frameURL=frame.url;
 // Touch ID names the site that receives the card: a frame from another site is named, with the page around it.
 const host=u=>{try{return new URL(u).hostname.replace(/^www\./,'');}catch{return u;}};let site=host(origin);if(origin!==httpsOrigin(wc.mainFrame))site+=' ('+host(wc.getURL())+')';
 if(!await confirmOwner(translate(settings.language,'fill {card} on {site}').replace('{card}',cardLabel(entry)).replace('{site}',site),'card'))return;
 if(wc.isDestroyed()||tab.id!==activeId||wc.getURL()!==url||tab.navigationVersion!==version||frame.isDestroyed?.()||frame.url!==frameURL)return {error:'The page changed. Try again.'};
 const card=wallet.get(id);if(!card)return;
 const frames=[frame,...(wc.mainFrame.framesInSubtree||[]).filter(f=>f!==frame&&!f.isDestroyed?.()&&httpsOrigin(f)===origin&&secureChain(f))];
 const result=await runFill(wc,frames,autofillScript({kind:'card',allowNumber:true,data:{name:card.name,number:card.number,month:card.month,year:card.year}}),origin);
 if(!result.filled)return {error:'No card fields found here. Click the card number field, then try again.'};
 wallet.touch(id)?.catch?.(()=>{});
 return {message:result.number?'Card filled. Enter the security code yourself.':'Card details filled. Some payment forms keep the card number in a separate box: right-click it to fill it too.'};
}
async function fillContact(tab,frame,id){
 if(!tab?.view||tab.space==='private')return {error:'Contacts are off in Private.'};
 const wc=tab.view.webContents;frame=fillTarget(tab,frame);if(!frame)return {error:'The page changed. Try again.'};
 const entry=wallet.getAddress(id);if(!entry)return {error:'That contact is no longer saved.'};
 const result=await runFill(wc,[frame],autofillScript({kind:'contact',data:entry}));
 if(!result.filled)return {error:'No contact fields found here.'};
 wallet.touchAddress(id)?.catch?.(()=>{});
 return {message:'Contact filled. Review the form before you send it.'};
}
function notifyFill(result){const text=result?.error||result?.message;if(text)feedback('note',{message:translate(settings.language,text)});}
// "My Card" from macOS Contacts, read once when asked (Contacts asks for permission the first time) and saved as an
// editable contact in Prism.
async function addMyCard(){
 if(process.platform!=='darwin')return {error:'Contacts is available on a Mac only.'};
 const script="const c=Application('Contacts');const me=c.myCard();if(!me)JSON.stringify(null);else{const first=l=>{try{const v=l();return v&&v.length?v[0]:null;}catch(e){return null;}};const a=first(()=>me.addresses());const v=f=>{try{return f()||'';}catch(e){return '';}};JSON.stringify({name:v(()=>me.name()),given:v(()=>me.firstName()),family:v(()=>me.lastName()),organization:v(()=>me.organization()),email:first(()=>me.emails())?v(()=>first(()=>me.emails()).value()):'',phone:first(()=>me.phones())?v(()=>first(()=>me.phones()).value()):'',street:a?v(()=>a.street()):'',city:a?v(()=>a.city()):'',state:a?v(()=>a.state()):'',postalCode:a?v(()=>a.zip()):'',country:a?v(()=>a.country()):''});}";
 let out;try{({stdout:out}=await require('node:util').promisify(require('node:child_process').execFile)('/usr/bin/osascript',['-l','JavaScript','-e',script],{timeout:60000,maxBuffer:65536}));}
 catch(error){return {error:/-1743|not allowed|Not authorized/i.test(String(error.stderr||error.message))?'Prism isn’t allowed to read Contacts. Allow it in System Settings → Privacy & Security → Automation, then try again.':'Couldn’t read your card from Contacts.'};}
 let me=null;try{me=JSON.parse(String(out).trim());}catch{}
 if(!me)return {error:'Contacts has no card marked as My Card. In Contacts, choose Card → Make This My Card.'};
 try{await wallet.saveAddress({...me,source:'Contacts'});}catch(error){return {error:error.message};}
 return {message:'Your card from Contacts is ready in AutoFill.'};
}
const cardDismissed=new Map();const {validCard,brandOf}=require('./wallet.cjs');
async function offerCard(origin,v,known){
 const pad=n=>String(n).padStart(2,'0'),labels=Object.fromEntries(Object.entries({save:'Save card?',update:'Update card?',username:'Name on card',card:'Card',never:'Never for This Site',later:'Not Now',saveButton:'Save',updateButton:'Update',note:'Encrypted on this Mac with Keychain',saved:'Card saved',updated:'Card updated'}).map(([k,x])=>[k,translate(settings.language,x)]));
 const reply=await savePrompt.ask({kind:'card',origin,username:v.name,cardSummary:brandOf(v.number).name+' •••• '+v.number.slice(-4)+' · '+pad(v.month)+'/'+String(v.year).slice(-2),update:known?.state==='newer',dark:nativeTheme.shouldUseDarkColors,reduceMotion:settings.reduceMotion||false,labels});
 if(reply?.action==='never'){settings.neverSaveCards=[...new Set([...(settings.neverSaveCards||[]),origin])].slice(-500);saveSettings();emit();return;}
 if(reply?.action!=='save'){if(reply?.reason!=='replaced')cardDismissed.set(origin,(cardDismissed.get(origin)||0)+1);return;}
 try{await wallet.save({...v,name:reply.username});}catch(error){feedback('note',{message:translate(settings.language,error.message)});}
}
// 0.72 "Save contact?": the same panel, with the name to edit and the address in one line.
const contactDismissed=new Map();
async function offerContact(origin,v,known){
 const labels=Object.fromEntries(Object.entries({save:'Save contact?',update:'Update contact?',username:'Name',card:'Address',never:'Never for This Site',later:'Not Now',saveButton:'Save',updateButton:'Update',note:'Encrypted on this Mac with Keychain',saved:'Contact saved',updated:'Contact updated'}).map(([k,x])=>[k,translate(settings.language,x)]));
 const reply=await savePrompt.ask({kind:'contact',origin,username:v.name,cardSummary:[v.street.split('\n')[0],v.city,v.postalCode].filter(Boolean).join(', '),update:known?.state==='newer',dark:nativeTheme.shouldUseDarkColors,reduceMotion:settings.reduceMotion||false,labels});
 if(reply?.action==='never'){settings.neverSaveContacts=[...new Set([...(settings.neverSaveContacts||[]),origin])].slice(-500);saveSettings();emit();return;}
 if(reply?.action!=='save'){if(reply?.reason!=='replaced')contactDismissed.set(origin,(contactDismissed.get(origin)||0)+1);return;}
 // A name changed in the panel no longer matches the first and last name the form had.
 const next={...(known?.value||v)},name=String(reply.username||'').trim();if(name!==v.name){delete next.given;delete next.family;}
 try{await wallet.saveAddress({...next,name});}catch(error){feedback('note',{message:translate(settings.language,error.message)});}
}
let clipboardWipe=null;async function confirmOwner(reason,kind){if(smoke)return !process.env.PRISM_TEST_DENY_TOUCH_ID;
 return require('./owner-check.cjs').confirmOwner({reason,touchID:systemPreferences,native:isMac?scriptAddon():null,
  // Last resort: no Touch ID and no login password on this Mac (or no native helper), or Windows.
  ask:async()=>{const answer=await dialog.showMessageBox(win,{type:'warning',message:translate(settings.language,kind==='card'?'Use a saved card?':kind==='space'?'Open this locked space?':kind==='phone'?'Sync your passwords and other secrets with this iPhone?':'Use a saved password?'),detail:isMac?translate(settings.language,'This Mac has no Touch ID. Make sure nobody else can see your screen.'):'Make sure nobody else can see your screen.',buttons:[translate(settings.language,'Cancel'),translate(settings.language,'Continue')],defaultId:0,cancelId:0});return answer.response===1;}});}
let scriptNative;function scriptAddon(){if(scriptNative===undefined)try{scriptNative=require('./native/prism-script.node');}catch{scriptNative=null;}return scriptNative;}
// Windows that extensions opened with chrome.windows.create; only these can be closed through the extension API.
const extensionWindows=new Set();
// Last position of the toolbar Extensions button, so an extension's panel opens right under it.
let toolbarAnchor=null,spaceIntent=null;
let undoable=null,lastCloseAt=0,warmedAt=0,warming=null;function offerUndo(message,run,count){undoable={run,at:Date.now()};feedback('undo',{message,count});}
// ⌘Z (and ⌃Z) outside a text field brings back what was closed or removed last: the latest sidebar edit that offered Undo,
// or else the last closed tab, favorite or pinned tab, in its old place. In a text field it is the usual Undo.
async function undoKey(){
 if(moodboard?.owns(BrowserWindow.getFocusedWindow())){moodboard.key('undo');return;}
 const wc=webContents.getFocusedWebContents?.()||BrowserWindow.getFocusedWindow()?.webContents;
 if(wc&&!wc.isDestroyed()){const editing=await wc.executeJavaScriptInIsolatedWorld(999,[{code:'(()=>{const e=document.activeElement;return !!e&&(e.isContentEditable||/^(INPUT|TEXTAREA|SELECT|IFRAME|FRAME)$/.test(e.tagName))})()'}]).catch(()=>false);if(editing){wc.undo();return;}}
 if(undoable&&undoable.at>=lastCloseAt){const pending=undoable;undoable=null;await pending.run();return;}
 const result=await action('reopen');if(result?.message)feedback('nothing-to-restore');
}
// Closing a pinned tab (0.33) keeps it in the sidebar: the page is unloaded and goes back to the address it was pinned
// with. Its close button then removes it; ⌘Z puts a removed one back in place.
// A tab dropped outside the window opens in a Lens window at the pointer (0.71). The page moves as it is, so nothing
// reloads; a sleeping tab loads there, and a pinned tab leaves a copy and keeps its place. Open as tab in the Lens brings
// the same page back, and closing it can be undone with ⌘Z like any tab.
const pulledTabs=new Set();
async function tabToLens(t,at=screen.getCursorScreenPoint()){if(!peek||!/^https?:/i.test(t?.url||''))return false;if(t.pip)await within(pip?.end('return'),1500);if(!tabs.includes(t)||t.closing)return false;
 const {url,view}=t,space=t.space;if(!view||t.pinned||t.favoriteId||t.hung){peek.openDropped({url,space,at});if(t.pinned&&!t.parked)await parkTab(t);else if(!t.pinned&&!t.favoriteId)await closeTab(t.id);return true;}
 captureNavigation(t);media?.forget(t.id);reader?.close(t.id);if(inspector?.owner()===view.webContents)inspector.close();if(htmlFullscreen===view.webContents)exitPageFullscreen();if(split?.ids.includes(t.id))split=splitLayout.withoutPage(split,t.id);
 const index=tabs.indexOf(t),wasActive=t.id===activeId;if(wasActive){closeFind(false);autofill?.dismiss();passwords?.cancelPicker();}
 tabSelection.remove(t.id);tabs.splice(index,1);t.lens=true;pulledTabs.add(t);win.contentView.removeChildView(view);view.setVisible(true);
 if(space!=='private'){sidePanels?.forgetTab(view.webContents.id);if(view.inExtensions){extensionApi?.removeTab(view.webContents);view.inExtensions=false;}}
 let icon='';try{icon=space==='private'?'':services?.images()[new URL(url).origin]?.icon||'';}catch{}
 peek.openDropped({url,space,at,live:{view,icon:/^https:/.test(icon)?icon:'',
  mayClose:async()=>{try{const dirty=await holdsInput(view.webContents);if(!dirty)return await extras.mayLeave({view,url:t.url},{show:false,window:null});const answer=await dialog.showMessageBox({type:'question',message:menuLabel('Close this tab and discard your input?'),buttons:[menuLabel('Keep tab'),menuLabel('Discard input')],defaultId:0,cancelId:0});return answer.response===1;}catch{return true;}},
  closed:()=>{pulledTabs.delete(t);if(!view.webContents.isDestroyed()){captureNavigation(t);if(!quitting){recentlyClosed.push(t,index);lastCloseAt=Date.now();}closePage(view.webContents);}t.view=null;},
  back:()=>{pulledTabs.delete(t);t.lens=false;if(!win||win.isDestroyed()||view.webContents.isDestroyed())return;view.webContents.setWindowOpenHandler(view._prismOpen);view._prismVisible=null;view._prismBounds=null;view._prismRadius=null;win.contentView.addChildView(view);
   t.lastUsed=Date.now();tabs.splice(Math.min(index,tabs.length),0,t);if(space!=='private'&&mainProfileTab(t)&&extensionApi){extensionApi.addTab(view.webContents,win);view.inExtensions=true;}
   const show=()=>{selectTab(t.id);emit();persist();};if(space===currentSpace())show();else action('space',space).then(show,()=>{emit();persist();});win.show();win.focus();}}});
 if(wasActive)afterActiveClosed();emit();persist();return true;}
const currentSpace=()=>space;
async function parkTab(t){if(t.closing)return;t.closing=true;try{await parkTabNow(t);}finally{t.closing=false;}}
async function parkTabNow(t){
 if(t.view){try{const dirty=await holdsInput(t.view.webContents);if(!dirty&&!await extras?.mayLeave(t))return;if(dirty){const result=await dialog.showMessageBox(win,{type:'question',message:translate(settings.language,'Close this tab and discard your input?'),buttons:[translate(settings.language,'Keep tab'),translate(settings.language,'Discard input')],defaultId:0,cancelId:0});if(result.response!==1)return;}}catch{}}
 if(t.pip)await within(pip?.end('close'),1500);if(!tabs.includes(t))return;media?.forget(t.id);const paired=!!split?.ids.includes(t.id);if(paired)split=splitLayout.withoutPage(split,t.id);
 const wasActive=t.id===activeId;if(wasActive)closeFind(false);dispose(t);
 if(t.home){t.url=t.home;t.title=t.homeTitle||t.title;}t.recovery=null;t.parked=true;t.error='';
 if(wasActive)afterActiveClosed();else if(paired)layout();
 emit();persist();feedback('pinned-closed');
}
// The page a pinned tab or favorite belongs to, when the tab is somewhere else now (0.71).
function pinnedHome(t){const home=t.favoriteId?library.bookmarks.find(b=>b.id===t.favoriteId)?.url:t.pinned?t.home:'';if(!home||!/^https?:/i.test(home)||!/^https?:/i.test(t.url||''))return '';const plain=u=>{try{const x=new URL(u);x.hash='';return x.href.replace(/\/$/,'');}catch{return u;}};return plain(home)===plain(t.url)?'':home;}
const homeRows=t=>t&&pinnedHome(t)?[{label:'Back to Pinned Page',click:()=>action('pin-back',{id:t.id})},{label:'Pin This Page Instead',click:()=>action('pin-here',{id:t.id})},{type:'separator'}]:[];
const sidebarEdit=require('./sidebar-edit.cjs');
const menuLabel=label=>translate(settings.language,label);
// raw (0.56): names, usernames and cards are shown as they are, never looked up as translations.
function localizedMenu(items){return items.map(({raw,...item})=>({...item,...(item.label&&!raw?{label:menuLabel(item.label)}:{}),...(item.submenu?{submenu:localizedMenu(item.submenu)}:{})}));}
const zoomSteps=[0.5,0.67,0.75,0.8,0.9,1,1.1,1.25,1.5,1.75,2,2.5,3];
function zoomActive(direction){const t=tabs.find(t=>t.id===activeId),wc=t?.view?.webContents;if(!wc||wc.isDestroyed())return;
 if(t.space!=='private'&&siteControls){siteControls.handle('site-zoom',{direction}).then(r=>{if(r?.zoom)feedback('zoom',r.zoom);}).catch(()=>{});return;}const current=wc.getZoomFactor(),base=settings.pageZoom||1;
 const next=direction===0?base:direction>0?zoomSteps.find(z=>z>current+0.001)??zoomSteps.at(-1):[...zoomSteps].reverse().find(z=>z<current-0.001)??zoomSteps[0];wc.setZoomFactor(next);feedback('zoom',Math.round(next*100));}
// ⌘⇧R (0.51): reload without any cache, like Chrome's hard reload. The page and everything it loads come from the
// network again (the HTTP cache and the service worker are bypassed), and the site's compiled-script cache is dropped
// first. Cookies, sign-ins and site storage stay.
async function hardReload(wc){if(!wc||wc.isDestroyed())return;try{const url=wc.getURL();if(/^https?:/.test(url))await wc.session.clearCodeCaches({urls:[url]}).catch(()=>{});}catch{}if(!wc.isDestroyed()){wc.reloadIgnoringCache();feedback('hard-reload');}}
// Shortcuts that work even when the page listens for the same keys (0.70: whatever keys the person chose for them).
const PAGE_KEYS={focus:()=>action('focus-toggle'),tempo:()=>action('tempo'),address:()=>command('l'),beam:()=>toggleBeam(),'new-tab':()=>command('k'),'private-tab':()=>privateTab(),'next-tab':()=>switchTab(1),'previous-tab':()=>switchTab(-1),'close-tab':()=>command('w'),reload:()=>command('r'),'hard-reload':()=>command('R'),bookmark:()=>command('d'),find:()=>command('f'),history:()=>togglePanel('history',s=>s==='history'),'reopen-tab':()=>command('reopen'),'copy-link':()=>action('copy-page-url'),'screenshot-full':()=>action('screenshot',{full:true}),'page-note':()=>togglePageNote(),settings:()=>togglePanel('appearance',settingsPane),downloads:()=>togglePanel('downloads',s=>s==='downloads'||s==='quick-downloads'),board:()=>toggleBoard(),inspect:()=>toggleInspector()};
// Tab keys as in Safari and Chrome (0.1 Beta): ⌘1–⌘8 pick that tab in the sidebar, ⌘9 the last one; ⌃Tab, ⌃⇧Tab and
// ⇧⌘] ⇧⌘[ step through them, wrapping round. The order is the sidebar's: pinned tabs first, tabs kept as favorites left out.
function sidebarTabs(){return tabs.filter(t=>inSpace(t,space)&&!library.bookmarks.some(b=>b.id===t.favoriteId)).sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned));}
function pickTab(n){const list=sidebarTabs();const t=n>=9?list[list.length-1]:list[n-1];if(t)selectTab(t.id);}
function stepTab(dir){const list=sidebarTabs();if(list.length<2)return;const i=list.findIndex(t=>t.id===activeId);selectTab(list[(i+dir+list.length)%list.length].id);}
// ⌃Tab (0.71): goes through your tabs newest first, and shows their pictures while ⌃ stays down (tab-pictures.cjs).
// Chosen from the menu, with a key that has no ⌃ in it, or with recent tabs turned off, it steps down the sidebar.
function switchTab(dir,event){const key=shortcutKeys.accelerator(settings.shortcuts,dir>0?'next-tab':'previous-tab');
 if(settings.tabSwitcher===false||event?.triggeredByAccelerator===false||!/(^|\+)Control\+/.test(key)||!tabPictures)return stepTab(dir);tabPictures.press(dir);}
const pictureSoon=(t,left=2)=>{clearTimeout(pictureSoon.timer);pictureSoon.timer=setTimeout(async()=>{if(t.id!==activeId||t.loading||power.saving||!tabPictures)return;const done=await tabPictures.take(t).catch(()=>false);if(!done&&left&&t.view&&t.space!=='private'&&t.id===activeId)pictureSoon(t,left-1);},900);pictureSoon.timer.unref?.();};
// ⇧⌘N, as in every browser: a new tab in Private.
function privateTab(){action('space','private').then(()=>{makeTab();command('l');}).catch(()=>{});}
// The fixed tab keys, for key presses in pages (the menu has them too, hidden).
function tabKey(input){if(input.type!=='keyDown'||input.alt||!(isMac?input.meta:input.control)||(isMac&&input.control))return false;const k=shortcutKeys.keyOfEvent(input);
 if(!input.shift&&/^[1-9]$/.test(k)){pickTab(Number(k));return true;}
 if(input.shift&&(k===']'||k==='[')){stepTab(k===']'?1:-1);return true;}return false;}
// A shortcut that opens something closes it when pressed again (0.1 Beta): Settings, Downloads, History and page notes
// (Prism's popover), Beam, Boards, the inspector. When it is open but another Prism window is in front, the press brings
// it forward instead. Plain actions (New tab, Save Image…) are not toggles.
function frontWindow(){const f=BrowserWindow.getFocusedWindow();return !f||f===win||f===toolWindows?.host?.();}
// One press is one toggle: if the same key reaches Prism twice (the page and the menu bar), the second within 150 ms is
// dropped instead of closing what the first opened.
const toggledAt=new Map();function twice(key){const now=Date.now(),was=toggledAt.get(key)||0;toggledAt.set(key,now);return now-was<150;}
// The popover is really on screen: its window is showing (macOS) or its view is (elsewhere).
function popoverShown(){if(!toolWindows?.visible())return false;const host=toolWindows.host?.();return host&&!host.isDestroyed()?host.isVisible():true;}
function togglePanel(section,owns){if(twice('panel:'+section))return;const shown=popoverShown()&&owns(String(toolWindows.section()||''));
 if(shown&&frontWindow()){toolWindows.closeAll('shortcut');return;}
 if(!frontWindow())win?.focus();if(!shown)win?.webContents.send('open-panel',section);}
function togglePageNote(){if(twice('note'))return;if(popoverShown()&&toolWindows.section()==='quick-note'&&frontWindow()){toolWindows.closeAll('shortcut');return;}pageNoteOpen();}
const settingsPane=s=>!!s&&!s.startsWith('quick-')&&s!=='history';
function toggleBeam(){if(twice('beam'))return;if(commandBar?.visible()){commandBar.hide();return;}commandBar?.open();}
function toggleBoard(){if(twice('board'))return;const bw=moodboard?.isOpen()?moodboard.window():null;if(bw&&bw.isVisible()){if(bw.isFocused())bw.close();else bw.focus();return;}moodboard?.open();}
function toggleInspector(){if(twice('inspect'))return;const tab=tabs.find(t=>t.id===activeId);if(inspector?.isOpen()&&inspector.owner()===tab?.view?.webContents){inspector.close();return;}action('inspect').then(r=>{if(r?.error)feedback('note',{message:r.error});});}
function pageNoteOpen(){action('page-note-open').then(r=>{if(r?.error)feedback('note',{message:r.error});},()=>{});}
function command(key) {
  if(key==='f'){if(!tabs.find(t=>t.id===activeId)?.view)return;find.open=true;emit();win.webContents.send('open-panel','find');findWindow?.open();}
  if(key==='y')win.webContents.send('open-panel','history');
  if(key==='reopen')action('reopen');
  if (key==='l') {win.webContents.focus(); win.webContents.send('focus-address');}
  // 0.35: ⌘T opens Beam (type an address, search or run anything); ⌘K opens a blank new tab.
  if (key==='t') commandBar?.open();
  if (key==='k') {makeTab(); command('l');}
  if (key==='w') action('tab-park',activeId);
  if (key==='d') action('bookmark-current');
  if (key==='r'){const wc=tabs.find(t=>t.id===activeId)?.view?.webContents;if(wc){wc.reload();feedback('reload');}}
  if (key==='R')hardReload(tabs.find(t=>t.id===activeId)?.view?.webContents);
}
// Prism's own picture in picture (pip.cjs) for a video on the page; Chromium's for a video inside a frame.
async function pictureInPicture(t,frame){if(!t?.view)return {error:'Open a video first.'};if(pip?.active()===t){await pip.end('return');return;}if(!frame||frame===t.view.webContents.mainFrame){if(await pip?.enter(t))return;}return togglePiP(t,frame);}
async function togglePiP(t,frame){
 if(!t?.view)return {error:'Open a video first.'};try{return frame?await frame.executeJavaScript(pipScript,true):await t.view.webContents.executeJavaScriptInIsolatedWorld(999,[{code:pipScript}],true);}catch{return {error:'This video cannot enter picture-in-picture. Its site or player may restrict it.'};}
}
// Electron 45 made clipboard.readText() return a Promise (the W3C clipboard shape), so a plain .trim() threw and the
// address bar and sidebar right-click menus never opened. This reads it either way.
async function readClipboardText(){try{const r=clipboard.readText();return String((r&&typeof r.then==='function'?await r:r)||'');}catch{return '';}}
async function action(name,value) {
  if(typeof name==='string'&&name.startsWith('integration-'))return integrations?.action(name,value);
 if(essentials.handles(name,value))return essentials.action(name,value);
 if(extras?.handles(name))return extras.action(name,value,tabs.find(x=>x.id===activeId));
 if(name==='privacy-report')return privacyReport?privacyReport.snapshot(Number(value?.span)===30?30:7):null;
 if(name==='privacy-report-reset'){privacyReport?.clear();return {message:'Privacy Report reset.'};}
 if(name.startsWith('archive-'))return archiveAction(name,value);
 if(name.startsWith('reading-'))return readingAction(name,value);
 if(name.startsWith('spectrum-'))return spectrumAction(name,value);
 if(name.startsWith('focus-'))return focusAction(name,value);
 if(name==='tempo')return findTempo(value);
 if(name==='tempo-dismiss'){tempoState=null;emit();return;}
 if(name==='tempo-copy'){const r=tempoState?.phase==='done'?tempoState:null;if(!r)return;const key=r.key?translate(settings.language,r.key.mode==='major'?'{key} major':'{key} minor').replace('{key}',r.key.name)+(r.key.camelot?' ('+r.key.camelot+')':''):'';clipboard.writeText([r.tempo?Math.round(r.tempo.bpm)+' BPM':'',key].filter(Boolean).join(' · '));feedback('copied');return;}
 if(name==='compact-reveal'){const next=!!value&&!!settings.compactMode;if(next!==compactReveal){compactReveal=next;layout();emit();}return;}
 if(name==='instagram-app-open'){
  const isPrivate=space==='private';
  instagramApp?.open({session:isPrivate?privateSession:session.fromPartition(browserPartition),isPrivate,space});
  return;
 }
 if(name==='copy-page-url'){const tab=tabs.find(t=>t.id===activeId);if(!tab?.url)return {error:'Open a page first.'};// Tracking and share parameters (utm_*, fbclid, YouTube si…) never go to the clipboard (0.43).
 await clipboard.writeText(require('./blocker.cjs').cleanLink(tab.url)||tab.url);feedback('link-copied');return {message:'Page link copied.'};}
 if(name.startsWith('account-')){
  if(space==='private')return {error:'Accounts are unavailable in Private.'};
  try{
   let result;
   if(name==='account-start')result=await accounts.start(value);
   else if(name==='account-verify')result=await accounts.verify(value);
   else if(name==='account-refresh')result=await accounts.refresh();
   else if(name==='account-upload')result=await accounts.upload(profile);
   else if(name==='account-devices')result=await accounts.devices();
   else if(name==='account-revoke')result=await accounts.revoke(String(value));
   else if(name==='account-logout')result=await accounts.logout();
   else if(name==='account-delete')result=await accounts.remove(value);
   else if(name==='account-export'){const data=await accounts.export();const choice=await dialog.showSaveDialog(win,{defaultPath:'Prism-account.json',filters:[{name:'JSON',extensions:['json']}]});if(!choice.canceled&&choice.filePath)fs.writeFileSync(choice.filePath,JSON.stringify(data,null,2),{mode:0o600});result={message:choice.canceled?'Export cancelled.':'Account exported.'};}
   else if(name==='account-download'){const {account}=await accounts.refresh();result=await action('profile-save',{name:account.profile.name,email:account.email,theme:account.profile.theme});}
   emit();return result;
  }catch(error){emit();return {error:error.message};}
 }
 if(name==='profile-save'){if(space==='private')return {error:'Profile is unavailable in Private.'};const next=normalizeProfile({...value,createdAt:profile.createdAt||(profileExists?null:new Date().toISOString())});if(!smoke){fs.mkdirSync(path.dirname(profileFile),{recursive:true});fs.writeFileSync(profileFile+'.tmp',JSON.stringify(next),{mode:0o600});fs.renameSync(profileFile+'.tmp',profileFile);}profile=next;profileExists=true;const {prismPresets,presetTheme}=require('./theme-presets.js');saveDesign(presetTheme(prismPresets.find(p=>p.name===profile.theme)),true);emit();return {message:'Profile saved on this Mac.'};}
 if(name==='profile-open'){if(space==='private')return {error:'Profile connections are unavailable in Private.'};const urls={gmail:'https://mail.google.com/',chatgpt:'https://chatgpt.com/',gemini:'https://gemini.google.com/'};if(urls[value]){const home=homeSpace(),existing=tabs.find(t=>t.space===home&&t.url.startsWith(urls[value]));if(existing)selectTab(existing.id);else makeTab(urls[value],true,home);}return;}
 if(name==='tab-rename'){const target=tabs.find(t=>t.id===value?.id&&inSpace(t,space));if(!target)return;target.customTitle=cleanTitle(value.title);persist();emit();return;}
 // 0.50: right-click on the sidebar's empty space or headers, and on the new tab page.
 if(name==='surface-menu'){const where=value?.where==='newtab'?'newtab':'sidebar',set=(key,v)=>action('set-setting',{key,value:v}),click=id=>()=>{if(!win.isDestroyed())win.webContents.executeJavaScript(`document.getElementById(${JSON.stringify(id)})?.click()`).catch(()=>{});},text=(await readClipboardText()).trim().slice(0,8192),openTabs=tabs.filter(t=>inSpace(t,space)&&!t.pinned&&!library.bookmarks.some(b=>b.id===t.favoriteId));
  const newTabKey=shortcutKeys.accelerator(settings.shortcuts,'new-tab');const common=[{label:'New Tab',...(newTabKey?{accelerator:newTabKey,registerAccelerator:false}:{}),click:()=>action('new')},{label:'Reopen Closed Tab',enabled:space!=='private',click:()=>action('reopen')}];
  const items=where==='newtab'?[...common,...(text?[{label:'Paste and Go',click:()=>action('navigate',text)}]:[]),{type:'separator'},{label:'Add Favorite…',enabled:space!=='private',click:click('add-bookmark')},{label:'Favorites',submenu:[{label:'Icons',type:'radio',checked:settings.favoriteStyle!=='cards',click:()=>set('favoriteStyle','icons')},{label:'Cards',type:'radio',checked:settings.favoriteStyle==='cards',click:()=>set('favoriteStyle','cards')}]},{type:'separator'},{label:'Customize Space…',enabled:space!=='private',click:()=>action('space-customize')},{label:'Settings…',accelerator:'CmdOrCtrl+,',click:()=>win.webContents.send('open-panel','appearance')}]
   :[...common,{type:'separator'},{label:'New Folder…',enabled:space!=='private',click:click('add-folder')},{label:'Add Pinned Tab…',enabled:space!=='private',click:click('add-bookmark')},{type:'separator'},...(space!=='private'&&webPanels?[{label:'Web Panels',submenu:webPanelMenu()}]:[]),{type:'separator'},{label:'Organize Tabs by Site',enabled:openTabs.length>1,click:()=>action('tabs-tidy')},{label:'Clean Up Tabs…',enabled:space!=='private'&&openTabs.length>1,click:()=>action('tabs-cleanup')},{label:'Close All Tabs',enabled:openTabs.length>0,click:()=>action('tabs-close',{mode:'all'})},{type:'separator'},{label:'Address Bar',submenu:[{label:'At the Top',type:'radio',checked:settings.addressBar!=='sidebar',click:()=>set('addressBar','top')},{label:'In the Sidebar',type:'radio',checked:settings.addressBar==='sidebar',click:()=>set('addressBar','sidebar')}]},{label:'Clear View',type:'checkbox',checked:!!settings.compactMode,click:()=>set('compactMode',!settings.compactMode)},{label:'Customize Space…',enabled:space!=='private',click:()=>action('space-customize')},{label:'Open Board',enabled:space!=='private',click:()=>moodboard?.open(space)}];
  Menu.buildFromTemplate(localizedMenu(items)).popup({window:win});return;}
 // Tab groups (0.50, tab-groups.cjs).
 if(['tab-group','tab-group-new','tab-ungroup','group-rename','group-ungroup','group-close','group-menu'].includes(name)){const G=require('./tab-groups.cjs'),commit=next=>{if(next&&next!==tabs)tabs.splice(0,tabs.length,...next);persist();emit();};
  if(name==='tab-group'){const a=tabs.find(x=>x.id===value?.id&&inSpace(x,space)),b=tabs.find(x=>x.id===value?.target&&inSpace(x,space));if(!a||!b)return;const next=G.join(tabs,a.id,b.id);if(next){commit(next);feedback('note',{message:translate(settings.language,'Added to group')+' · '+b.groupName});nameGroup(b.group);}return;}
  if(name==='tab-group-new'){const a=tabs.find(x=>x.id===value&&inSpace(x,space));if(a&&G.create(tabs,a.id)){commit();win.webContents.executeJavaScript(`window.prismRenameGroup?.(${JSON.stringify(a.group)})`).catch(()=>{});}return;}
  if(name==='tab-ungroup'){const a=tabs.find(x=>x.id===value&&inSpace(x,space));if(a)commit(G.leave(tabs,a.id)||tabs);return;}
  const members=tabs.filter(x=>x.group&&x.group===value?.group&&inSpace(x,space));if(!members.length)return;
  if(name==='group-rename'){if(G.rename(members,value.group,value.name)){for(const x of members)x.smartName=false;userMemory?.groupNamed(value.name);commit();}return;}
  if(name==='group-ungroup'){G.ungroup(members,value.group);commit();return;}
  if(name==='group-close'){for(const m of [...members].sort((x,y)=>(x.id===activeId)-(y.id===activeId)))await closeTab(m.id);persist();emit();return;}
  if(name==='group-menu'){Menu.buildFromTemplate(localizedMenu([{label:'Rename Group…',click:()=>win.webContents.executeJavaScript(`window.prismRenameGroup?.(${JSON.stringify(value.group)})`).catch(()=>{})},{label:'New Tab in Group',click:()=>{const t=makeTab('',true,space);G.join(tabs,t.id,members.at(-1).id);commit();command('l');}},{type:'separator'},{label:'Ungroup',click:()=>action('group-ungroup',{group:value.group})},{label:'Close Group',click:()=>action('group-close',{group:value.group})}])).popup({window:win});return;}}
 if(name==='tab-menu'){const target=tabs.find(t=>t.id===value&&inSpace(t,space));if(!target)return;const favoriteIds=new Set(library.bookmarks.map(b=>b.id));const others=sidebarEdit.closeTargets(tabs,target.id,'others',space,favoriteIds),below=sidebarEdit.closeTargets(tabs,target.id,'below',space,favoriteIds);
  const memoryLine=(()=>{const m=require('./tab-memory.cjs');return m.memoryLabel(m.tabMemory(tabs,app.getAppMetrics()).get(target.id),text=>translate(settings.language,text));})();
  Menu.buildFromTemplate(localizedMenu([
   ...(target.url?[{label:memoryLine,enabled:false,raw:true},{type:'separator'}]:[]),
   // 0.1 Beta: an extension using the debugger on this tab (e.g. Claude) can be stopped here, as from Chrome's infobar.
   ...(target.debuggedBy?[{label:'Stop '+target.debuggedBy+' Controlling This Tab',click:()=>{try{extensionApis?.stopDebugger(target.view.webContents.id);}catch{}}},{type:'separator'}]:[]),
   {label:'Rename Tab…',click:()=>win.webContents.send('rename-tab',target.id)},
   {label:'Use Page Title',enabled:!!target.customTitle,click:()=>action('tab-rename',{id:target.id,title:''})},
   ...(!target.pinned&&!target.favoriteId?[target.group?{label:'Remove from Group',click:()=>action('tab-ungroup',target.id)}:{label:'Add to New Group',click:()=>action('tab-group-new',target.id)}]:[]),
   {type:'separator'},
   ...homeRows(target),
   {label:target.pinned?'Unpin Tab':'Pin Tab',click:()=>action('pin-tab',target.id)},
   ...essentials.tabMenu(target),
   {label:'Duplicate Tab',enabled:!!target.url,click:()=>action('tab-duplicate',target.id)},
   ...(space!=='private'?[{label:'Add to Reading List',enabled:/^https?:/i.test(target.url||''),click:()=>action('reading-add',target.id)}]:[]),
   {label:'Add to Folder',enabled:!!target.url&&space!=='private',submenu:[{label:'Pinned',click:()=>action('tab-to-folder',{id:target.id,folder:''})},...(library.folders.length?[{type:'separator'}]:[]),...library.folders.map(folder=>({label:folder,click:()=>action('tab-to-folder',{id:target.id,folder})}))]},
   ...homeMenu(target.url),
   {label:'Move to Lens Window',enabled:/^https?:/i.test(target.url||''),click:()=>action('tab-to-lens',{id:target.id})},
   ...(split?[{label:'Add to Split View',enabled:!!target.url&&!split.ids.includes(target.id)&&split.ids.length<4,click:()=>action('split-add',{id:target.id})}]:[{label:'Split with Current Tab',enabled:target.id!==activeId&&!!target.url,click:()=>action('split-start',{id:target.id,mode:'vertical'})}]),
   // A group of two to four pages opens side by side in one go.
   ...(groupPages=>groupPages.length>=2&&groupPages.length<=4?[{label:'Show Group Side by Side',click:()=>action('split-start',{ids:groupPages.map(t=>t.id)})}]:[])(target.group?tabs.filter(t=>t.group===target.group&&t.url&&inSpace(t,space)):[]),
   ...(watchRow=>watchRow?[{label:'Tell Me When This Page Changes',type:'checkbox',checked:watchRow.on,click:watchRow.toggle}]:[])(extras?.watchMenu(target)),
   {label:'Never Sleep This Tab',type:'checkbox',checked:!!target.keepAwake,enabled:!!target.url,...(target.id===activeId&&shortcutKeys.accelerator(settings.shortcuts,'keep-awake')?{accelerator:shortcutKeys.accelerator(settings.shortcuts,'keep-awake'),registerAccelerator:false}:{}),click:()=>action('protect',target.id)},
   // Private (0.63.1): the same Stay signed in switch as the site popover (private-keep.cjs).
   ...(target.space==='private'&&/^https?:/i.test(target.url||'')?[{label:'Stay Signed In',type:'checkbox',checked:privateKeep.keeps(target.url),click:()=>privateKeep.set(target.url,!privateKeep.keeps(target.url))}]:[]),
   {type:'separator'},
   ...(target.pinned?[...(!target.parked?[{label:'Close Tab',click:()=>action('tab-park',target.id)}]:[]),{label:'Remove Pinned Tab',click:()=>action('close',target.id)}]:[{label:'Close Tab',click:()=>action('close',target.id)}]),
   {label:'Close Other Tabs',enabled:others.length>0,click:()=>action('tabs-close',{id:target.id,mode:'others'})},
   {label:'Close Tabs Below',enabled:below.length>0,click:()=>action('tabs-close',{id:target.id,mode:'below'})}
  ])).popup({window:win});return;}
 if(name==='tab-duplicate'){const target=tabs.find(t=>t.id===value&&inSpace(t,space));if(!target?.url)return;const copy=makeTab(target.url,true,target.space);if(target.customTitle)copy.customTitle=target.customTitle;persist();emit();feedback('duplicated');return;}
 // 0.39.2: a tab dragged onto Favorites becomes a favorite, and the tab itself becomes that favorite's page.
 if(name==='tab-to-favorite'){const target=tabs.find(t=>t.id===value?.id&&inSpace(t,space));if(!target?.url||space==='private'||!/^https?:/.test(target.url))return;let b=library.bookmarks.find(x=>x.favorite&&x.url===target.url);
  if(!b){b=bookmark({url:target.url,title:target.customTitle||target.title});b.favorite=true;const at=Number.isInteger(value.index)?Math.max(0,Math.min(value.index,library.bookmarks.filter(x=>x.favorite).length)):Infinity;const favs=library.bookmarks.filter(x=>x.favorite);const before=favs[at];if(before)library.bookmarks.splice(library.bookmarks.indexOf(before),0,b);else library.bookmarks.push(b);}
  target.favoriteId=b.id;target.pinned=false;saveLibrary();persist();emit();feedback('added-to-favorites');return;}
 if(name==='tab-to-folder'){const target=tabs.find(t=>t.id===value?.id&&inSpace(t,space));if(!target?.url||space==='private')return;const folder=String(value.folder||'').slice(0,200);if(folder&&!library.folders.includes(folder))return;library.bookmarks.push(bookmark({url:target.url,title:target.customTitle||target.title,folder}));saveLibrary();emit();feedback('added-to-folder',folder);return;}
 if(name==='tabs-close'){const anchor=value?.mode==='all'?null:tabs.find(t=>t.id===value?.id&&inSpace(t,space));if(!anchor&&value?.mode!=='all')return;const ids=sidebarEdit.closeTargets(tabs,anchor?.id,value.mode,space,new Set(library.bookmarks.map(b=>b.id))).sort((x,y)=>(x===activeId)-(y===activeId));let closed=0;for(const id of ids){const before=tabs.length;await closeTab(id);if(tabs.length<before)closed++;}
  // Close all lands on the new tab page (logo, wordmark, recently closed), even when favourites or pinned tabs stay open.
  if(value.mode==='all'&&closed){const blank=tabs.find(x=>inSpace(x,space)&&!x.url);if(blank)selectTab(blank.id);else if(!tabs.some(x=>x.id===activeId))showEmptySpace();}
  if(closed)offerUndo('{n} tabs closed',async()=>{for(let i=0;i<closed;i++)await action('reopen');},closed);return;}
 // Toolbar Extensions: open an extension's own panel (action popup) under the Extensions button, as Chrome does.
 if(name==='extension-action'){const id=String(value?.id||'');const ext=services.extensionRows().find(e=>e.id===id&&e.loaded);if(!ext)return {error:'Turn the extension on first.'};toolWindows.closeAll();
  if(!ext.hasPopup&&!ext.hasSidePanel){const tab=tabs.find(t=>t.id===activeId&&t.space!=='private'&&t.view);if(!tab)return {error:'Open a page first.'};try{extensionApi.api.browserAction.activateClick({extensionId:id,tabId:tab.view.webContents.id});}catch(error){return {error:error.message};}return;}
  if(!ext.hasPopup)return sideAction(id);
  const a=toolbarAnchor,[cw]=win.getContentSize(),anchorRect=a?{x:a.left,y:a.y-28,width:Math.max(1,a.x-a.left),height:28}:{x:cw-48,y:8,width:28,height:28};
  // electron-chrome-extensions 4.9's own popup never sizes or shows under Electron 44, so Prism opens the panel itself.
  const content=win.getContentBounds();return services.extensionAction('popup',id,{right:content.x+anchorRect.x+anchorRect.width,bottom:content.y+anchorRect.y+anchorRect.height});}
 if(name==='undo'){const pending=undoable;undoable=null;if(pending)await pending.run();return;}
 // Organize tabs by topic (0.70): with Claude or Apple Intelligence, open tabs become named groups by what they are
 // about; undo puts the order and the old groups back. Without an AI, or if it fails, tabs are sorted by site as before.
 if(name==='tabs-tidy'&&space!=='private'&&ai?.beamName()){const where=space,open=tabs.filter(x=>inSpace(x,where)&&!x.pinned&&!x.favoriteId&&x.url);
  if(open.length>=3){feedback('note',{message:menuLabel('Organizing tabs…')});try{const groups=await ai.tabTopics(open.map(x=>({id:x.id,title:x.customTitle||x.title,url:x.url})));
   const before=tabs.map(x=>x.id),tags=new Map(tabs.map(x=>[x.id,[x.group||'',x.groupName||'']]));{const next=require('./tab-topics.cjs').applyTopics(tabs,where,groups);tabs.splice(0,tabs.length,...next);}tidyUndo=before;tidyGroups=tags;persist();emit();
   offerUndo(menuLabel('Tabs organized by topic'),()=>action('tabs-untidy'));return;}catch{}}}
 if(name==='tabs-tidy'){tidyUndo=tabs.map(t=>t.id);tidyGroups=null;tabs=tidyOrder(tabs,space);persist();emit();offerUndo('Tabs organized by site',()=>action('tabs-untidy'));return {message:'Tabs arranged by site. Pinned tabs stay in place.'};}
if(name==='tabs-cleanup'){return await suggestCleanup();}
 if(name==='tabs-cleanup-cancel'){if(cleanup){cleanup=null;emit();}return;}
 if(name==='tabs-cleanup-close'){const plan=cleanup;cleanup=null;if(!plan||plan.space!==space){emit();return;}const tc=require('./tab-cleanup.cjs'),before=activeId;let n=0;
  for(const item of plan.items){const t=tabs.find(x=>x.id===item.id);if(!t||!tc.eligible(t,{activeId,space,inSpace}))continue;await closeTab(t.id);if(!tabs.includes(t))n++;}
  emit();if(n)offerUndo(n===1?menuLabel('Closed 1 tab'):menuLabel('Closed {n} tabs').replace('{n}',n),async()=>{for(let i=0;i<n;i++)await action('reopen');if(tabs.some(x=>x.id===before))selectTab(before);},n);return {closed:n};}
 if(name==='tabs-untidy'){if(tidyGroups){for(const x of tabs){const tag=tidyGroups.get(x.id);if(tag){x.group=tag[0];x.groupName=tag[1];}}tidyGroups=null;}if(tidyUndo){const ranks=new Map(tidyUndo.map((id,i)=>[id,i]));tabs.sort((a,b)=>(ranks.get(a.id)??Infinity)-(ranks.get(b.id)??Infinity));tidyUndo=null;persist();emit();}return;}
 // Three or four pages at once (split-layout.cjs): {ids:[…]} in their order, the current page first if it is among them.
 if(name==='split-start'&&Array.isArray(value?.ids)){const ids=[...new Set(value.ids.map(Number))].filter(id=>tabs.some(t=>t.id===id&&t.url&&inSpace(t,space))).slice(0,4);if(ids.length<2)return {error:'Choose two to four open pages.'};
  inspector?.close();toolWindows?.closeAll();split=ids.length===2?{ids,mode:value.mode==='horizontal'?'horizontal':'vertical',ratio:.5}:{ids,mode:splitLayout.fits(value.mode,ids.length)?value.mode:splitLayout.defaultLayout(ids.length,pageArea?.width),sizes:{}};
  for(const id of ids)attach(tabs.find(t=>t.id===id));selectTab(ids.includes(activeId)?activeId:ids[0]);layout();emit();return;}
 // One more page next to the ones already shown, up to four.
 if(name==='split-add'){const add=tabs.find(t=>t.id===Number(value?.id??value)&&t.url&&inSpace(t,space));if(!add)return {error:'Open a page first.'};
  if(!split)return action('split-start',{id:add.id,mode:'vertical'});if(split.ids.includes(add.id)){selectTab(add.id);return;}if(split.ids.length>=4)return {error:'Split view shows up to four pages.'};
  const ids=[...split.ids,add.id];split=splitLayout.insert(split,split.ids.at(-1),split.mode==='horizontal'||split.mode==='rows'?'bottom':'right',add.id,pageArea?.width)||{ids,mode:splitLayout.defaultLayout(ids.length,pageArea?.width),sizes:{}};
  inspector?.close();toolWindows?.closeAll();attach(add);selectTab(add.id);layout();emit();return;}
 if(name==='split-layout-menu'&&split){const n=split.ids.length;Menu.buildFromTemplate(localizedMenu([
   ...splitLayout.LAYOUTS[n].map(mode=>({label:splitLayout.layoutName(mode,n),type:'radio',checked:split.mode===mode,click:()=>action('split-mode',mode)})),
   {type:'separator'},
   ...(n>2?[{label:'Even Sizes',enabled:Object.keys(split.sizes||{}).length>0,click:()=>action('split-size',{even:true})},{label:'Move Pages Around',click:()=>action('split-swap')}]:[{label:'Swap Pages',click:()=>action('split-swap')}]),
   {type:'separator'},{label:'End Split View',click:()=>action('split-end')}])).popup({window:win,...(Number.isFinite(value?.x)&&Number.isFinite(value?.y)?{x:Math.round(value.x),y:Math.round(value.y)}:{})});return;}
 if(name==='split-size'&&splitLayout.isMulti(split)){if(value?.even){split.sizes=splitLayout.even(split.sizes,value.key);layout();emit();return;}
  split.sizes=splitLayout.resize(split.sizes||{},split.geometry,String(value?.key||''),Number(value?.i),Number(value?.pos));layout();value?.done?emit():emitLazy();return;}
 if(name==='split-start'){const current=tabs.find(t=>t.id===activeId),other=tabs.find(t=>t.id===value?.id&&inSpace(t,space));if(!current?.url||!other?.url||current===other)return {error:'Choose two different open pages.'};inspector?.close();split={ids:[current.id,other.id],mode:value.mode==='horizontal'?'horizontal':'vertical',ratio:.5};attach(other);toolWindows?.closeAll();splitIn(other);layout();emit();return;}
 if(name==='split-end'){if(splitLayout.isMulti(split)){split=null;layout();emit();return;}endSplit(tabs.find(x=>x.id===split?.ids.find(id=>id!==activeId)));return;}
 if(name==='split-away'&&split){const gone=tabs.find(x=>x.id===value&&split.ids.includes(x.id));if(!gone)return;if(splitLayout.isMulti(split)){const was=gone.id===activeId;split=splitLayout.withoutPage(split,gone.id);if(was)selectTab(split.ids[0]);layout();emit();return;}if(gone.id===activeId)selectTab(split.ids.find(id=>id!==gone.id));endSplit(gone);return;}
 // Dragging a tab or favorite over the page: the page is shown as a picture so the sidebar can draw drop zones on it.
 if(name==='prewarm-tool'){toolWindows?.prewarm();return;}
 if(name==='drag-split-begin'){const shown=tabs.find(x=>x.id===activeId),picture=async v=>{const image=v?await v.webContents.capturePage().catch(()=>null):null;return image&&!image.isEmpty()?image.resize({width:Math.min(1000,Math.max(1,image.getSize().width))}).toDataURL():null;};
  // With a split, each page is drawn where it is, and the drop zones are worked out per page.
  const panes=split?await Promise.all(split.ids.map(async id=>{const v=tabs.find(x=>x.id===id)?.view;return v?._prismVisible?{id,rect:v.getBounds(),image:await picture(v)}:null;})):null;
  const image=panes?null:await picture(shown?.view);overlay=true;layout();return {image,area:pageArea,split:!!split,panes:panes?.filter(Boolean)||null,full:!!split&&split.ids.length>=4};}
 if(name==='drag-split-end'){overlay=false;layout();return;}
 if(name==='split-drop'&&value){overlay=false;const dragged=tabs.find(x=>x.id===value.id&&inSpace(x,space)&&x.url),side=['left','right','top','bottom'].includes(value.side)?value.side:'center';
  if(!dragged){layout();return {error:'Open a page first.'};}
  // Dropped on one page of a split: its middle (or any part, once four are shown) puts the tab there; an edge adds it
  // beside that page.
  const onto=split&&split.ids.includes(Number(value.target))?Number(value.target):null;
  if(onto!==null&&dragged.id!==onto&&(side==='center'||split.ids.length>=4&&!split.ids.includes(dragged.id))){if(split.ids.includes(dragged.id)){const a=split.ids.indexOf(dragged.id),b=split.ids.indexOf(onto);[split.ids[a],split.ids[b]]=[split.ids[b],split.ids[a]];}else split.ids[split.ids.indexOf(onto)]=dragged.id;attach(dragged);selectTab(dragged.id);layout();emit();return;}
  if(onto!==null&&side!=='center'&&dragged.id!==onto&&(split.ids.length>2||!split.ids.includes(dragged.id))){const next=splitLayout.insert(split,onto,side,dragged.id,pageArea?.width);if(next){inspector?.close();toolWindows?.closeAll();split=next.ids.length===2?splitLayout.toPair({mode:side==='top'||side==='bottom'?'horizontal':'vertical'},next.ids):next;attach(dragged);selectTab(dragged.id);layout();emit();return;}}
  if(side==='center'){selectTab(dragged.id);layout();emit();return;}
  const first=side==='left'||side==='top',mode=side==='left'||side==='right'?'vertical':'horizontal';let otherId;
  if(split){otherId=split.ids[first?1:0];if(otherId===dragged.id)otherId=split.ids[first?0:1];}
  else{const active=tabs.find(x=>x.id===activeId);otherId=active&&active!==dragged&&active.url&&inSpace(active,space)?active.id:tabs.filter(x=>x!==dragged&&x.url&&inSpace(x,space)).sort((a,b)=>b.lastUsed-a.lastUsed)[0]?.id;}
  const other=tabs.find(x=>x.id===otherId);if(!other){selectTab(dragged.id);layout();emit();return;}
  inspector?.close();toolWindows?.closeAll();split={ids:first?[dragged.id,other.id]:[other.id,dragged.id],mode,ratio:split?.ratio||.5};attach(other);attach(dragged);splitIn(dragged);selectTab(dragged.id);layout();emit();return;}
 if(name==='split-mode'&&split){if(splitLayout.isMulti(split)){if(splitLayout.fits(value,split.ids.length)&&value!==split.mode){split.mode=value;split.sizes={};}layout();emit();return;}split.mode=value==='horizontal'?'horizontal':'vertical';layout();emit();return;}
 if(name==='split-ratio'&&split&&!splitLayout.isMulti(split)){if(typeof value==='number'&&Number.isFinite(value)){split.ratio=Math.max(.25,Math.min(.75,value));delete split.pull;layout();emit();return;}
  // Dragging: past a quarter the smaller page keeps its size and goes with the finger. Let go far enough out and it
  // closes; otherwise it comes back.
  if(value?.done){const at=split.pull??split.ratio;if(at<AWAY||at>1-AWAY&&!splitDocked()){endSplit(tabs.find(t=>t.id===split.ids[at<AWAY?0:1]));return;}
   const second=tabs.find(t=>t.id===split.ids[1]),axis=splitAxis(),from=second?.view?.getBounds()[axis];delete split.pull;if(at!==split.ratio&&second?.view)slides.enter(second.view,{[axis]:from-splitBounds(pageArea,split.mode,split.ratio)[1][axis]});layout();emit();return;}
  if(Number.isFinite(value?.at)){const at=Math.max(0,Math.min(1,value.at));split.ratio=Math.max(.25,Math.min(.75,at));split.pull=at;if(at<.25){const v=tabs.find(t=>t.id===split.ids[1])?.view;if(v&&!split.raised){win.contentView.addChildView(v);split.raised=true;}}layout();emitLazy();}return;}
 if(name==='panel-moving'){slides.go();return;}
 if(name==='split-swap'&&splitLayout.isMulti(split)){split.ids.unshift(split.ids.pop());layout();emit();return;}
 if(name==='split-swap'&&split){split.ids.reverse();
  // They change places in front of you, each from where it was.
  if(!splitDocked()){const next=splitBounds(pageArea,split.mode,split.ratio),axis=splitAxis();split.ids.forEach((id,i)=>{const v=tabs.find(t=>t.id===id)?.view;if(v?._prismVisible)slides.enter(v,{[axis]:v.getBounds()[axis]-next[i][axis]});});}
  layout();emit();return;}
 if(name==='inspect'){const tab=tabs.find(t=>t.id===activeId);if(!tab?.view)return {error:'Open a page first.'};toolWindows?.closeAll();inspector.open(tab.view.webContents);return;}
 if(name==='inspect-close'){inspector.close();return;}
 if(name==='pip')return pictureInPicture(tabs.find(t=>t.id===activeId));
 if(name==='media'&&typeof value==='string'){if(value==='show'){const id=media?.tabId();if(id!=null)selectTab(id);return;}if(value==='pip'){const tab=tabs.find(x=>x.id===media?.tabId());return tab?pictureInPicture(tab):undefined;}if(['toggle','back','forward','close'].includes(value))return media?.control(value);return;}
 if(name==='pip-return'){const tab=pip?.active();if(tab)await pip.end('return');return;}

  if(name==='autofill-dismiss'){autofill?.dismiss();return;}
  if(name?.startsWith('wallet-')||name?.startsWith('contact-')){if(space==='private')return {error:'Cards and contacts are off in Private.'};
   if(name==='wallet-list')return wallet.list();
   if(name==='wallet-save'){try{await wallet.save(value);}catch(error){return {error:error.message};}return {message:'Card saved encrypted on this Mac.'};}
   if(name==='wallet-update'){try{await wallet.update(String(value?.id||''),value||{});}catch(error){return {error:error.message};}return {message:'Card updated.'};}
   if(name==='wallet-remove'){try{await wallet.remove(value);}catch(error){return {error:error.message};}return {message:'Card removed.'};}
   // Showing a number needs Touch ID every time; it is sent to Settings grouped in fours and never logged.
   if(name==='wallet-reveal'){const entry=wallet.get(String(value||''));if(!entry)return {error:'That card is no longer saved.'};if(!await confirmOwner(translate(settings.language,'show your card')+' '+cardLabel(entry),'card'))return {error:'Card not shown.'};return {number:entry.number.replace(/(.{4})(?=.)/g,'$1 ')};}
   if(name==='contact-list')return wallet.addresses();
   if(name==='contact-save'){try{await wallet.saveAddress(value||{});}catch(error){return {error:error.message};}return {message:'Contact saved.'};}
   if(name==='contact-remove'){try{await wallet.removeAddress(value);}catch(error){return {error:error.message};}return {message:'Contact removed.'};}
   if(name==='contact-my-card')return addMyCard();}
  if(name==='page-ai-open-selection'){if(space==='private')return {error:'Translation is disabled in Private.'};await toolWindows.open('page-assistant');toolWindows.get()?.webContents.send('open-panel','translate-selection');return;}
  if(name==='page-ai-preview')return pageAssistant.prepare(value);
  if(name==='page-ai-run')return pageAssistant.run(value);
  if(name==='page-ai-cancel'){pageAssistant.cancel();return;}
  if(name==='ai-status')return ai.status();
  if(name==='ai-save-key')return ai.saveKey(value);
  if(name==='ai-clear-key'){pageAssistant.cancel();return ai.clearKey();}
  if(name==='ai-rename-suggest')return ai.suggest(value?.id);
  if(name==='ai-rename-apply')return ai.apply(value);
  if(name==='open-chatgpt'){if(space==='private')return {error:'AI is disabled in Private.'};makeTab('https://chatgpt.com/',true,homeSpace());return;}
  if(name==='open-shortcuts'){await shell.openPath('/System/Applications/Shortcuts.app');return;}
  if(name==='update-check'){if(settings.chromiumCheck!==false)chromiumCheck.check().catch(()=>{});return updater.check();}
  if(name==='whats-new'){showWhatsNew();return;}
  if(name==='update-install'){if(updater.snapshot().status!=='ready')return;installUpdateRequested=true;win.close();return;}
  const t=tabs.find(t=>t.id===activeId);
  // Beam's own shortcuts sit with the rest of what Prism learned (0.70.2): typed text → the page it opens.
  const withShortcuts=list=>{if(!list)return list;const cb=require('./command-bar.cjs'),titles=new Map();for(const h of library.history){const k=cb.pageKey(h.url);if(!titles.has(k))titles.set(k,h.title||'');}
   return {...list,shortcuts:space==='private'?[]:cb.shortcuts(library.beamPicks).slice(0,30).map(x=>({id:'shortcut:'+x.typed,typed:x.typed,page:x.key,title:titles.get(x.key)||''}))};};
  if(name==='memory-list')return withShortcuts(userMemory?.loaded?userMemory.list():null);
  if(name==='memory-add'){if(space==='private')return;userMemory?.remember(String(value||''));return withShortcuts(userMemory?.list());}
  if(name==='memory-edit'){userMemory?.edit(String(value?.id||'').replace(/^fact:/,''),String(value?.text||''));return withShortcuts(userMemory?.list());}
  if(name==='memory-forget'){const id=String(value||'');if(id.startsWith('shortcut:')){if(library.beamPicks){delete library.beamPicks[id.slice(9)];saveLibrary();}}else userMemory?.forget(id);return withShortcuts(userMemory?.list());}
  if(name==='memory-clear'){const answer=smoke?{response:1}:await dialog.showMessageBox(win,{type:'warning',message:menuLabel('Forget everything Prism remembers?'),detail:menuLabel('Things you told it and what it learned from use are deleted from this Mac.'),buttons:[menuLabel('Cancel'),menuLabel('Forget All')],defaultId:0,cancelId:0});if(answer.response===1){userMemory?.clear();delete library.beamPicks;saveLibrary();}return withShortcuts(userMemory?.list());}
  if(name==='translate-toggle'){if(!t?.view)return {error:'Open a page first.'};if(!t.translation){await translator.check(t);if(!t.translation)return {error:menuLabel('This page is already in your language.')};}const r=await translator.toggle(t);if(r?.code==='download'){translator.menu(t,menuLabel)[0]?.click?.();}return r?.error?{error:menuLabel(r.error)}:undefined;}
  if(name==='translate-menu'){if(!t?.translation)return;const items=translator.menu(t,menuLabel);if(!items.length)return;Menu.buildFromTemplate(items).popup({window:win,...(Number.isFinite(value?.x)&&Number.isFinite(value?.y)?{x:Math.round(value.x),y:Math.round(value.y)}:{})});return;}
  if(name==='blocker-toggle'||name==='blocker-site'){if(name==='blocker-toggle')blocker.toggle(value);else blocker.toggleSite(t?.url,space==='private');emit();return {message:'Protection changed. Reload the page to apply cosmetic changes.'};}
  // Site controls (src/site-controls.cjs), for the active tab.
  if(name==='site-info'){const info=await siteControls.info(),images=info.site&&!info.private&&services?.images();return images?{...info,icon:images[tabs.find(t=>t.id===activeId)?.url]?.icon||images[info.site]?.icon||''}:info;}
  if(name==='private-keep-remove'){if(typeof value==='string'&&value.length<300)privateKeep.forget(value);return;}
  if(name.startsWith('site-')){const r=await siteControls.handle(name,value);if(r!==null)return r;}
  // Prism passkeys (src/passkeys.cjs): listed without keys; removal asks first.
  if(name==='passkey-list')return space==='private'?{entries:[]}:{entries:passkeys.list()};
  if(name==='passkey-remove'){const row=passkeys.list().find(p=>p.credentialId===value?.id);if(!row)return;const answer=await dialog.showMessageBox(win,{type:'question',message:translate(settings.language,'Remove this passkey?'),detail:row.rpId+'\n'+(row.userName||''),buttons:[translate(settings.language,'Cancel'),translate(settings.language,'Remove')],defaultId:0,cancelId:0});if(answer.response===1){passkeys.remove(row.credentialId);await secureFile(passkeyFile).flush();}return;}
  if(name.startsWith('password-')){if(space==='private')return {error:'Password vault is disabled in Private.'};if(name==='password-add')return savedTo(vaultFile,passwords.add(value));
   if(name==='password-reveal'&&!await confirmOwner('show a saved password'))return {error:'Password not shown.'};
   if(name==='password-copy'){const field=value?.field==='password'?'password':'username';if(field==='password'&&!await confirmOwner('copy a saved password'))return {error:'Password not copied.'};const text=passwords.copy(value?.id,field);clipboard.writeText(text);
    // A copied password leaves the clipboard after a minute unless something else replaced it.
    if(field==='password'){clearTimeout(clipboardWipe);clipboardWipe=setTimeout(async()=>{if(await readClipboardText()===text)clipboard.writeText('');},60000);clipboardWipe.unref?.();}feedback(field==='password'?'password-copied':'username-copied');return;}
   // Password Checkup (0.70): open the site's change-password page (/.well-known/change-password when it answers, else the site).
   if(name==='password-change-site'){const row=passwords.list().entries.find(e=>e.id===value);if(!row)return;const {changePasswordURL}=require('./password-health.cjs');let url=row.origin;try{const probe=changePasswordURL(row.origin),res=probe&&await require('electron').net.fetch(probe,{method:'GET',credentials:'omit',signal:AbortSignal.timeout(4000)});if(res?.ok)url=probe;}catch{}selectTab(makeTab(url,false,space).id);win?.focus();return;}
   const methods={'password-health':'healthSummary','password-checkup':'healthCheck','password-list':'list','password-begin-edit':'beginEdit','password-reveal':'reveal','password-update':'update','password-delete':'remove','password-pick':'resolvePicker','password-close-edit':'closeEdit','password-close-manager':'closeManager'};if(name==='password-checkup')usedFeature('passwords');if(methods[name])return savedTo(vaultFile,await passwords[methods[name]](value));}
  if(name==='reopen'){const saved=recentlyClosed.pop(space,typeof value?.url==='string'?value.url:undefined);if(!saved)return {message:'No closed tabs in this space.'};feedback('reopened');const existing=saved.favoriteId&&tabs.find(x=>x.space===space&&x.favoriteId===saved.favoriteId);if(existing){selectTab(existing.id);return;}const {index,...fields}=saved;const tab=makeTab(saved.url,false,space);Object.assign(tab,fields);if(tab.pinned){tab.parked=false;tab.home=tab.home||tab.url;}if(Number.isInteger(index)){tabs.splice(tabs.indexOf(tab),1);tabs.splice(Math.max(0,Math.min(index,tabs.length)),0,tab);}if(!library.bookmarks.some(b=>b.id===tab.favoriteId))delete tab.favoriteId;selectTab(tab.id);return;}
  if(name==='find-close'){closeFind(value!==false);return;}
  if(name==='find'&&t?.view){const query=String(value?.query||'').slice(0,500);if(!query){t.view.webContents.stopFindInPage('clearSelection');find.query='';find.matches=0;find.active=0;findWindow?.update(find);emit();return;}find.open=true;const next=query===find.query&&!!value?.next;find.query=query;find.requestId=t.view.webContents.findInPage(query,{forward:value?.forward!==false,findNext:!next});layout();emit();return;}
  if(name==='history-list')return space==='private'?[]:library.history.filter(x=>(x.title+' '+x.url).toLowerCase().includes(String(value||'').toLowerCase())).slice(0,200);
  if(name==='history-open'){if(space!=='private'&&cleanURL(value))openPage(cleanURL(value));return;}
  if(name==='history-remove'){if(space!=='private'){library.history=library.history.filter(x=>x.url!==value);integrations?.forget('history',[{url:value}]);saveLibrary();}return;}
  if(name==='history-clear'){if(space==='private')return;const answer=await dialog.showMessageBox(win,{message:'Clear browsing history?',detail:'This also removes history suggestions. Bookmarks and sign-ins are kept.'+(integrations?.snapshot().phone.phones.length?' If history syncs with your iPhone, it is cleared there too.':''),buttons:['Cancel','Clear history'],defaultId:0,cancelId:0});if(answer.response===1){library.history=[];delete library.beamPicks;integrations?.forget('history','all');saveLibrary();}return;}
  // Clear browsing data (clear-data.cjs): history, cookies and site data, and the cache, for a time range, in every
  // space that isn't Private (each space's own profile too).
  if(name==='clear-data-open')return openClearData();
  if(name==='clear-browsing-data'){if(space==='private')return {error:'Private keeps nothing to clear.'};const C=require('./clear-data.cjs'),choice=C.valid(value),T=k=>translate(settings.language,k);
   if(!choice.history&&!choice.cookies&&!choice.cache)return {error:T('Choose what to clear.')};
   const answer=smoke&&process.env.PRISM_TEST_CLEAR_CONFIRM!=='no'?{response:1}:await dialog.showMessageBox(win,{type:'question',message:T('Clear browsing data?'),detail:T(C.LABELS[choice.range])+'\n'+C.ITEMS.filter(([k])=>choice[k]).map(([,l])=>T(l)).join('\n')+(choice.cookies?'\n\n'+T(choice.range==='all'?'You’ll be signed out of all sites.':'You’ll be signed out of the sites you visited in that time.'):'')+(choice.history&&integrations?.snapshot().phone.phones.length?'\n'+T('History is cleared on your iPhone too.'):''),buttons:[T('Cancel'),T('Clear')],defaultId:0,cancelId:0});
   if(answer.response!==1)return {cancelled:true};
   const from=C.startOf(choice.range),all=choice.range==='all',{keep,gone}=C.splitHistory(library.history,from);
   // The sites to sign out of: the ones visited in the range (and the open tabs when Prism keeps no history).
   const hosts=C.hostsOf([...gone.map(r=>r.url),...(settings.privacyEverywhere?tabs.filter(t=>t.space!=='private').map(t=>t.url):[])]);
   const sessions=[...new Set([session.fromPartition(browserPartition),...(settings.profiles||[]).map(p=>{try{return profileSession(p.id);}catch{return null;}}),...profileSessions.values()].filter(Boolean))];
   for(const ses of sessions){if(choice.cookies)await C.clearSite(ses,{all,hosts});if(choice.cache)await C.clearCache(ses);}
   if(choice.history&&gone.length){library.history=keep;if(all)delete library.beamPicks;integrations?.forget('history',all?'all':gone.map(r=>({url:r.url})));saveLibrary();}
   emit();return {message:T('Browsing data cleared'),cleared:{history:choice.history?gone.length:0,sites:all?null:hosts.size}};}
  if(name==='permissions-list')return space==='private'?[]:[...permissions.rows(),...devices.rows().map(d=>({...d,permission:'device'}))];
  if(name==='device-remove'){if(space!=='private'&&value?.origin)devices.remove(value.origin,value.key);return siteControls?.info();}
  if(name==='print'||name==='save-page'){const tab=tabs.find(t=>t.id===activeId),wc=tab?.view?.webContents;if(!wc||wc.isDestroyed()||!/^(https?|file):/.test(wc.getURL()))return {error:'Open a page first.'};
   if(name==='print'){wc.print({},(ok,reason)=>{if(!ok&&reason&&reason!=='Print job canceled'&&reason!=='cancelled')console.error('Print failed: '+reason);});return;}
   const base=(wc.getTitle()||'Page').replace(/[\\/:*?"<>|]+/g,' ').trim().slice(0,120)||'Page',{canceled,filePath}=await dialog.showSaveDialog(win,{defaultPath:path.join(app.getPath('downloads'),base+'.html'),filters:[{name:translate(settings.language,'Web page, complete'),extensions:['html']}]});
   if(canceled||!filePath)return;try{await wc.savePage(filePath,'HTMLComplete');return {message:translate(settings.language,'Page saved')};}catch(error){return {error:error.message};}}
  if(name==='extension-menu'){extensionMenu(value?.id);return;}
  if(name==='permission-reset'){if(space!=='private'&&value){permissions.reset(value.origin,value.permission);return {message:'Permission reset. Reload the site to end existing access.'};}return;}
  if(name==='gmail-add'&&space!=='private'){const existing=library.bookmarks.find(b=>require('./gmail.cjs').gmailURL(b.url));if(existing)existing.favorite=true;else library.bookmarks.push(bookmark({title:'Gmail',url:'https://mail.google.com/mail/u/0/#inbox',favorite:true}));saveLibrary();emit();return {message:'Gmail is in Favorites. Open it and sign in to load your inbox.'};}
  // Gmail preview (0.69): opens at once from what the Gmail tab last reported (gmail.cjs), asks the tab for a fresh
  // list, and wakes a sleeping Gmail tab in the background so the list fills in while the preview is open. A message
  // being read keeps the preview open when the pointer leaves; a click elsewhere closes it.
  if(name==='gmail-hover-keep'){clearTimeout(gmailTimer);return;}
  if(name==='gmail-hover-end'){if(gmailPanel?.reading&&toolWindows?.section()==='quick-gmail'&&toolWindows.visible())return;gmailGeneration++;clearTimeout(gmailTimer);gmailTimer=setTimeout(()=>{if(toolWindows?.section()==='quick-gmail')toolWindows.closeAll();},400);return;}
  if(name==='gmail-hover'&&space!=='private'&&settings.gmailPreview){const b=library.bookmarks.find(b=>b.id===value?.id&&b.favorite);const gmail=require('./gmail.cjs');if(!b||!gmail.gmailURL(b.url)||toolWindows.visible()&&toolWindows.section()!=='quick-gmail')return;clearTimeout(gmailTimer);const generation=++gmailGeneration;const tab=favoriteTab(tabs,b,space);
   const live=tab?.view&&!tab.view.webContents.isDestroyed();if(live)tab.view.webContents.send('prism-gmail-refresh');else if(tab&&tab.url&&!tab.parked&&!(settings.leanMemory&&await memoryManager?.underPressure()))wakeKeptAwake(tab);
   const waking=!!tab?.view&&!live;const data=tab&&gmailInbox.has(tab)?{...gmailInbox.get(tab),type:'list'}:{type:'list',messages:[],loading:!!tab?.view,message:tab?.view?'Loading your inbox…':'Open Gmail once in Prism and your inbox shows up here.'};
   if(space==='private'||generation!==gmailGeneration)return;const same=gmailPanel?.id===b.id&&toolWindows.visible()&&toolWindows.section()==='quick-gmail';gmailPanel={id:b.id,tabId:tab?.id??null,reading:same&&gmailPanel.reading};if(same)return;await toolWindows.open('quick-gmail',value.anchor);if(generation!==gmailGeneration&&!toolWindows.visible())return;toolWindows.get()?.webContents.send('gmail-preview',{...data,waking,id:b.id});return;}
  if(name==='gmail-read'&&space!=='private'&&gmailPanel){const t=tabs.find(x=>x.id===gmailPanel.tabId);const thread=String(value?.thread||'').slice(0,25),legacy=String(value?.legacy||'').slice(0,20);if(!/^\d*$/.test(thread)||!/^[0-9a-f]*$/i.test(legacy)||!thread&&!legacy)return;gmailPanel.reading=true;clearTimeout(gmailTimer);if(!t?.view||t.view.webContents.isDestroyed())return {error:'Gmail is asleep. Hover the favorite again in a moment.'};t.view.webContents.send('prism-gmail-read',{thread,legacy,keepUnread:settings.gmailKeepUnread===true});return;}
  // Glance (0.71, site-glance.cjs): the same hover popover as Gmail, for Calendar, Notion, Figma and GitHub favorites.
  if(name==='glance-hover-keep'){clearTimeout(glanceTimer);return;}
  if(name==='glance-hover-end'){gmailGeneration++;clearTimeout(glanceTimer);glanceTimer=setTimeout(()=>{if(toolWindows?.section()==='quick-glance')toolWindows.closeAll();},400);return;}
  if(name==='glance-hover'&&space!=='private'&&settings.glancePreview!==false){const glance=require('./site-glance.cjs'),b=library.bookmarks.find(b=>b.id===value?.id&&b.favorite),kind=b&&glance.glanceKind(b.url);if(!kind||toolWindows.visible()&&toolWindows.section()!=='quick-glance')return;
   clearTimeout(glanceTimer);const generation=++gmailGeneration,tab=favoriteTab(tabs,b,space),live=tab?.view&&!tab.view.webContents.isDestroyed();
   if(live)tab.view.webContents.send('prism-glance-refresh');else if(tab&&tab.url&&!tab.parked&&!(settings.leanMemory&&await memoryManager?.underPressure()))wakeKeptAwake(tab);
   const k=glance.KINDS[kind],data=tab&&glanceData.has(tab)?glanceData.get(tab):{kind,items:[],label:k.label,loading:!!tab?.view,message:tab?.view?'Loading…':k.empty};
   if(generation!==gmailGeneration)return;const same=glancePanel?.id===b.id&&toolWindows.visible()&&toolWindows.section()==='quick-glance';glancePanel={id:b.id,tabId:tab?.id??null};if(same)return;
   await toolWindows.open('quick-glance',value.anchor);if(generation!==gmailGeneration&&!toolWindows.visible())return;toolWindows.get()?.webContents.send('glance-preview',{...data,id:b.id,open:k.open,waking:!!tab?.view&&!live});return;}
  // The popover asks once it is on screen too, so a list that arrived while it was still loading is not lost.
  if(name==='glance-current'&&glancePanel&&space!=='private'){const glance=require('./site-glance.cjs'),b=library.bookmarks.find(x=>x.id===glancePanel.id),kind=b&&glance.glanceKind(b.url),t=tabs.find(x=>x.id===glancePanel.tabId);if(!kind)return null;const k=glance.KINDS[kind];
   return t&&glanceData.has(t)?{...glanceData.get(t),id:b.id,open:k.open}:{kind,items:[],label:k.label,loading:!!t?.view,message:t?.view?'Loading…':k.empty,id:b.id,open:k.open};}
  if(name==='glance-open'&&space!=='private'){const glance=require('./site-glance.cjs'),b=library.bookmarks.find(b=>b.id===value?.id),kind=b&&glance.glanceKind(b.url);if(!kind)return;toolWindows.closeAll();glancePanel=null;
   const target=favoriteTab(tabs,b,space)||makeTab(b.url,false);target.favoriteId=b.id;selectTab(target.id);const url=value?.url?glance.itemURL(kind,value.url):'';if(url&&target.view&&target.view.webContents.getURL()!==url)await target.view.webContents.loadURL(url).catch(()=>{});return;}
  if(name==='gmail-back'){if(gmailPanel)gmailPanel.reading=false;return;}
  if(name==='gmail-open'&&space!=='private'){const id=value&&typeof value==='object'?value.id:value;const b=library.bookmarks.find(b=>b.id===id);const gmail=require('./gmail.cjs');if(!b||!gmail.gmailURL(b.url))return;toolWindows.closeAll();gmailPanel=null;const target=favoriteTab(tabs,b,space)||makeTab(b.url,false);target.favoriteId=b.id;selectTab(target.id);const legacy=value&&typeof value==='object'?value.legacy:'';const href=gmail.threadURL(target.view?.webContents.getURL()||b.url,legacy);if(href&&(legacy||!/#inbox(?:$|[/?])/.test(target.view?.webContents.getURL()||'')))await target.view?.webContents.loadURL(href);return;}
  if(name==='memory-trim'){toolWindows?.release();await memoryManager.trim();return {message:'Eligible idle tabs released and disposable HTTP cache cleared.'};}
  if(name==='performance-stats'){const metrics=app.getAppMetrics();return {memoryMiB:metrics.reduce((n,p)=>n+p.memory.workingSetSize/1024,0),cpuPercent:metrics.reduce((n,p)=>n+p.cpu.percentCPUUsage,0),awake:tabs.filter(t=>t.view).length,sleeping:tabs.filter(t=>!t.view&&t.url).length,processes:metrics.map(p=>({type:p.type,memoryMiB:p.memory.workingSetSize/1024})).sort((a,b)=>b.memoryMiB-a.memoryMiB),tabs:require('./tab-memory.cjs').heaviest(tabs,metrics,8,t=>!spaceLocked(t.space))};}
  if(name==='apply-design-preset'){saveDesign(value,true);return;}
  if(name==='restore-custom-theme'){saveDesign(customTheme);return;}
  if(name==='default-browser-status')return defaultBrowserStatus(app);
  if(name==='browser-offer')return smoke?process.env.PRISM_TEST_BROWSER_OFFER||'':browserOffer(app);
  if(name==='make-default-browser')return smoke?{available:false,isDefault:false,message:'Default-browser changes are disabled in tests.'}:requestDefaultBrowser(app);
  if(name==='open-default-settings'){if(!smoke)await shell.openExternal('x-apple.systempreferences:com.apple.Desktop-Settings.extension');return;}
  if(name==='finish-onboarding'){settings.onboardingComplete=true;if(settings.firstThings.length&&!settings.firstAt)settings.firstAt=Date.now();saveSettings();countDay();welcomeFlow?.finish(windowFrame(),{held:!!value?.grows});emit();return;}
  // The first launch: where the setup page's logo sits (the stage lands there), and a key or click that hurries the stage.
  if(name==='welcome-ready')return welcomeFlow?await welcomeFlow.ready(value):{stage:'none'};
  if(name==='welcome-skip'){welcomeFlow?.skip();return;}
  if(name==='welcome-growth')return welcomeFlow?.growth()||null;
  if(name==='welcome-grow')return welcomeFlow?.grow(value)||false;
  // What will you use Prism for (setup-plan.cjs): a ready-made setup, or one built from the person's own words by Apple
  // Intelligence on this Mac (a guess from keywords when it is not there). Applying checks the plan again.
  if(name==='setup-plan'){const plans=require('./setup-plan.cjs'),ready=plans.planFor(String(value?.purpose||''),settings.language);if(ready)return ready;
   // quick: what Prism reads off the words by itself, at once (known: they name a field; more: Apple Intelligence
   // may still improve on it, so the page asks again without quick and swaps the answer in if it is still there).
   // A plan from the person's own words may name sites of their field that the page doesn't carry: it gets them
   // beside the plan (name, address, colour, drawn icon), and their own icons start loading now.
   const text=String(value?.text||'').slice(0,200),where={language:settings.language,region:app.getLocaleCountryCode?.()||''},fast=value?.quick===true?plans.quickPlan(text,where):null;
   const made=fast?fast.plan:await plans.customPlan(text,{...where,ai:space==='private'?null:ai,report:(step,why)=>console.warn('Setup: Apple Intelligence gave no '+step+' ('+why+')')}),extras=plans.extrasFor(made);
   if(space!=='private')services?.warmIcons(Object.values(extras).filter(e=>!e.icon).map(e=>e.url)).catch(()=>{});
   return {...made,extras,...(fast?{known:fast.known,more:fast.more&&space!=='private'}:{})};}
  if(name==='setup-apply'){if(space==='private')return {error:'Setup is unavailable in Private.'};const plans=require('./setup-plan.cjs');
   const r=plans.applyPlan(value?.plan,{spaces:settings.spaces,bookmarks:library.bookmarks,setupSpaces:settings.setupSpaces,firstRun:!settings.onboardingComplete,occupied:[...new Set(tabs.filter(t=>t.space!=='private').map(t=>t.space||'personal'))],settingsNow:settings});
   if(!r)return {error:'Invalid setup.'};const gone=settings.spaces.filter(s=>!r.spaces.some(x=>x.id===s.id));
   settings.spaces=profilesLib.cleanSpaces(r.spaces,settings.profiles);Object.assign(settings,r.settings);settings.setupPurpose=r.purpose;settings.setupLabel=r.label;settings.setupSpaces=r.setupSpaces;
   {const P=require('./setup-presets.js');settings.firstThings=(Array.isArray(value.plan?.highlights)?value.plan.highlights:[]).map(l=>P.featureOf(l)?.key).filter(Boolean).slice(0,3);settings.firstDone=[];settings.firstAt=0;}
   for(const s of gone){delete selectedInSpace[s.id];integrations?.forget('spaces',[{id:s.id}]);}saveSettings();setupMenu();
   if(r.home&&validSpace(settings.spaces,r.home)&&space!==r.home)await action('space',r.home);else if(!validSpace(settings.spaces,space))await action('space',homeSpace());
   const {prismPresets,presetTheme}=require('./theme-presets.js'),preset=prismPresets.find(p=>p.name===r.accent);if(preset)saveDesign({...presetTheme(preset),radius:designTheme.radius,rowHeight:designTheme.rowHeight},true);
   emit();return {favorites:r.favorites,purpose:r.purpose,label:r.label,accent:r.accent};}
  // First run (0.64): the favorites picker asks for the icons of the sites it offers.
  if(name==='warm-icons'&&Array.isArray(value)){if(space!=='private')services?.warmIcons(value.filter(u=>typeof u==='string'&&/^https:\/\//.test(u)).slice(0,24)).catch(()=>{});return;}
  if(name==='import-chrome')return importBrowser({browser:'chrome'});
  // Frequently visited sites for the start page (0.63): the most visited sites of this space, by origin, leaving out
  // favorites (already shown above them). Nothing in Private or with history off.
  if(name==='top-sites'){if(space==='private'||settings.privacyEverywhere)return [];const fav=new Set(library.bookmarks.filter(b=>b.favorite).map(b=>{try{return new URL(b.url).origin;}catch{return '';}}));const by=new Map();
   for(const h of spaceHistory()){let o;try{const u=new URL(h.url);if(!/^https?:$/.test(u.protocol))continue;o=u.origin;}catch{continue;}if(fav.has(o))continue;const row=by.get(o)||{url:o+'/',host:new URL(o).hostname.replace(/^www\./,''),visits:0,last:0};row.visits+=Number(h.visits)||1;row.last=Math.max(row.last,Number(h.visitedAt)||0);by.set(o,row);}
   return [...by.values()].sort((a,b)=>b.visits-a.visits||b.last-a.last).slice(0,Math.min(12,Math.max(1,Number(value)||8))).map(({url,host})=>({url,host}));}
  // The start page (0.1.1, start-page.js): what is typed there is answered like in Beam, from this Mac. Where the search
  // engine may suggest too (start-suggest), fewer rows leave room for its suggestions.
  if(name==='start-query'&&typeof value==='string'){const q=value.trim().slice(0,300);if(!q)return [];const bar=require('./command-bar.cjs'),asked=bar.words(q).split(/\s+/).filter(Boolean),named=e=>{const have=bar.words(e.title).split(/\s+/);return asked.every(w=>have.some(x=>x.startsWith(w)));};return bar.rank(q,commandEntries(q).filter(e=>e.kind!=='ai'&&(e.kind!=='action'||named(e))),startSuggests(q)?4:6,Date.now(),beamPicks()).map(e=>({id:e.id,kind:e.kind,title:e.title,detail:e.detail,hint:e.hint,icon:e.icon,key:bar.keyOf(e)}));}
  if(name==='start-suggest'&&typeof value==='string'){const q=value.trim().slice(0,300);if(!startSuggests(q))return [];const where=space,rows=await searchSuggestions(q);return space===where?rows.map(({id,kind,title,icon})=>({id,kind,title,icon})):[];}
  if(name==='start-picked'&&typeof value?.query==='string'&&typeof value.key==='string'){beamPicked(value.query.slice(0,300),value.key.slice(0,2000));return;}
  if(name==='start-run'&&typeof value?.id==='string'&&typeof value.query==='string')return commandRun(value.id,{query:value.query.slice(0,300),alt:false});
  // What was left half way: the tabs closed last, the newest unread page of the Reading List, then the latest pages.
  if(name==='start-resume'){if(space==='private'||settings.privacyEverywhere)return [];const seen=new Set([...tabs.filter(x=>inSpace(x,space)).map(x=>x.url),...library.bookmarks.filter(b=>b.favorite).map(b=>b.url)]),out=[];
   const add=(row,max)=>{if(out.length>=max||!/^https?:/.test(row.url||'')||seen.has(row.url)||searchEngines.isSearchURL(row.url))return;let u;try{u=new URL(row.url);}catch{return;}if(row.from==='history'&&u.pathname==='/')return;seen.add(row.url);out.push({...row,title:String(row.title||u.hostname).slice(0,200)});};
   for(const r of recentlyClosed.list(space,4))add({...r,from:'closed'},2);for(const r of readingList.readingView(library.readingList).unread.slice(0,3))add({id:r.id,url:r.url,title:r.title,minutes:r.minutes,from:'reading'},out.length+1>3?3:out.length+1);
   for(const h of spaceHistory().slice(0,40))add({url:h.url,title:h.title,from:'history'},3);return out.slice(0,3);}
  if(name==='import-sources')return importSources();
  if(name==='import-missing'){if(space==='private')return [];const missing=migrate.detect({home:importHome(),...(smoke?{applications:[]}:{})}).missing;await Promise.all(missing.map(async b=>{b.icon=await browserIcon(b.id,b.app);if(b.icon)b.installed=true;delete b.app;}));return missing;}
  if(name==='import-browser')return importBrowser(value);
  if(name==='import-disk-access'){if(!smoke)await shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_AllFiles');return;}
  if(name==='import-bookmark-file'){if(space==='private')throw Error('Import in Personal or Work.');const chosen=await dialog.showOpenDialog(win,{title:'Import bookmarks from Chrome, Safari or another browser',properties:['openFile'],filters:[{name:'Bookmark HTML or JSON',extensions:['html','htm','json']}]});if(chosen.canceled)return {message:'Import canceled.'};const file=chosen.filePaths[0];if(fs.statSync(file).size>20*1024*1024)throw Error('Choose an export smaller than 20 MB.');return importBookmarks(bookmarkFile(await fs.promises.readFile(file,'utf8')),'Browser export');}
  if(name==='set-design-theme'){saveDesign(value);return;}
  if(name==='reset-design-theme'){saveDesign(defaultTheme);return;}
  if(name==='import-design-theme'){const choice=await dialog.showOpenDialog(win,{properties:['openFile'],filters:[{name:'Prism theme',extensions:['json']}]});if(!choice.canceled){if(fs.statSync(choice.filePaths[0]).size>65536)throw Error('Theme file is too large.');saveDesign(JSON.parse(fs.readFileSync(choice.filePaths[0],'utf8')));}return;}
  if(name==='export-design-theme'){const choice=await dialog.showSaveDialog(win,{defaultPath:'Prism-theme.json',filters:[{name:'Prism theme',extensions:['json']}]});if(!choice.canceled)fs.writeFileSync(choice.filePath,JSON.stringify(designTheme,null,2),{mode:0o600});return;}
  // The tabs of the other spaces, asked for once when a sidebar swipe starts so the next space is visible beside this one
  // (0.69). Private is never included.
  if(name==='space-preview')return settings.spaces.filter(s=>s.id!==space).map(s=>{if(spaceLocked(s.id))return {id:s.id,locked:true,activeId:null,tabs:[]};const list=tabs.filter(t=>inSpace(t,s.id)&&!library.bookmarks.some(b=>b.id===t.favoriteId));return {id:s.id,activeId:selectedInSpace[s.id]??list[0]?.id??null,tabs:list.slice(0,60).map(t=>({id:t.id,title:t.customTitle||t.title,url:t.url,sleeping:!t.view&&!!t.url,loading:!!t.loading,keepAwake:t.keepAwake,pinned:t.pinned,parked:t.parked,group:t.group,groupName:t.groupName,groupColor:t.groupColor}))};});
  // The icons of up to three sites open in each space, for the spaces popover (0.69). Nothing in or about Private.
  if(name==='space-sites'){if(space==='private')return [];const images=services?.images()||{};return settings.spaces.map(s=>{const icons=new Map();if(spaceLocked(s.id))return {id:s.id,icons:[],locked:true};for(const t of tabs){if(icons.size===3)break;if(!inSpace(t,s.id)||!/^https?:/.test(t.url||''))continue;let origin='';try{origin=new URL(t.url).origin;}catch{continue;}const icon=images[t.url]?.icon||images[origin]?.icon;if(icon&&!icons.has(origin))icons.set(origin,icon);}return {id:s.id,icons:[...icons.values()]};});}
  if(name==='space'){if(!validSpace(settings.spaces,value))throw Error('Invalid space');if(spaceLocked(value)&&!await unlockSpace(value))throw Error('Locked');pageAssistant?.cancel();split=null;inspector?.close();if(instagramApp?.isOpen()&&instagramApp.isPrivate()!==(value==='private'))instagramApp.close();space=value;const next=tabs.find(x=>x.id===selectedInSpace[space]&&inSpace(x,space))||tabs.find(x=>inSpace(x,space)&&!x.parked);if(next)selectTab(next.id);else showEmptySpace();return;}
  // Spaces (src/spaces.cjs): up to 40 of the user's own, each with a name, an icon and a colour; the spaces popover
  // (spaces-ui.js) switches, creates, customizes and deletes them. Deleting one closes its tabs.
  if(name==='space-add'){const r=addSpace(settings.spaces,value||{});unlockedSpaces.add(r.space.id);settings.spaces=profilesLib.cleanSpaces(r.spaces,settings.profiles);saveSettings();setupMenu();await action('space',r.space.id);emit();return {id:r.space.id};}
  if(name==='site-home'&&space!=='private'){const S=require('./spaces.cjs'),host=S.routeHost(value?.url);if(!host||value.space&&!validSpace(settings.spaces,value.space)||value.space==='private')return;const was=S.routeSpace(settings.spaces,value.url);if(was===(value.space||null))return;
   // The rule goes with its own host; a wider one of another space (figma.com for docs.figma.com) stays for the rest.
   const before=settings.spaces,to=before.find(s=>s.id===value.space);settings.spaces=before.map(s=>{if(!s.routes)return s;const left=s.routes.filter(r=>r!==host&&(value.space||!host.endsWith('.'+r)));const next={...s};if(left.length)next.routes=left;else delete next.routes;return next;});
   if(to){const now=settings.spaces.find(s=>s.id===to.id);if((now.routes||[]).length>=S.MAX_ROUTES){settings.spaces=before;return {error:'This space already has 30 sites.'};}settings.spaces=updateSpace(settings.spaces,to.id,{routes:[...(now.routes||[]),host]});}
   saveSettings();emit();offerUndo(to?menuLabel('{site} opens in {space} from now on').replace('{site}',host).replace('{space}',menuLabel(to.name)):menuLabel('{site} opens in any space').replace('{site}',host),()=>{settings.spaces=settings.spaces.map(s=>{const old=before.find(x=>x.id===s.id);if(!old)return s;const next={...s};if(old.routes)next.routes=old.routes;else delete next.routes;return next;});saveSettings();emit();});return;}
  if(name==='space-update'){if(value&&value.locked===false&&settings.spaces.find(s=>s.id===value.id)?.locked){unlockedSpaces.delete(value.id);if(!await unlockSpace(value.id))return {error:'locked'};}if(value?.locked===true)unlockedSpaces.add(value.id);const was=settings.spaces.find(s=>s.id===value?.id),before=was?.name,profileBefore=was?.profile||'';settings.spaces=profilesLib.cleanSpaces(updateSpace(settings.spaces,value?.id,value||{}),settings.profiles);saveSettings();if(value&&'making' in value)spectrum.recheck();const now=settings.spaces.find(s=>s.id===value?.id);if(now?.name!==before)setupMenu();if(now&&(now.profile||'')!==profileBefore)reopenSpace(now.id);emit();return;}
  if(name==='space-move'){settings.spaces=moveSpace(settings.spaces,value?.id,value?.beforeId);saveSettings();setupMenu();emit();return;}
  if(name==='space-remove'){const id=typeof value==='string'?value:value?.id,target=settings.spaces.find(s=>s.id===id);if(!target)return;if(settings.spaces.length<=1)return {error:translate(settings.language,'Keep at least one space.')};
   // The spaces popover asks first (confirmed); anything else gets the native question when the space has open pages.
   if(value?.confirmed!==true&&tabs.some(t=>inSpace(t,target.id)&&t.url)){const answer=await dialog.showMessageBox(win,{type:'question',message:translate(settings.language,'Delete this space?'),detail:'“'+target.name+'” · '+translate(settings.language,'Its open tabs will close.'),buttons:[translate(settings.language,'Cancel'),translate(settings.language,'Delete space')],defaultId:0,cancelId:0});if(answer.response!==1)return;}
   settings.spaces=removeSpace(settings.spaces,target.id);integrations?.forget('spaces',[{id:target.id}]);saveSettings();if(space===target.id)await action('space',homeSpace());
   for(const tab of tabs.filter(t=>inSpace(t,target.id)))dispose(tab);tabs=tabs.filter(t=>!inSpace(t,target.id));delete selectedInSpace[target.id];persist();setupMenu();emit();return;}
  // Right-clicking the space switcher opens the popover straight to customizing the current space.
  // Profiles (profiles.cjs): made, renamed and deleted only from the space editor. Deleting one erases its cookies and
  // site data; its spaces go back to the main profile and their pages reopen there.
  if(name==='profile-add'){const r=profilesLib.addProfile(settings.profiles||[],value||{});settings.profiles=r.profiles;saveSettings();emit();return {id:r.profile.id,name:r.profile.name};}
  if(name==='profile-rename'){settings.profiles=profilesLib.renameProfile(settings.profiles||[],value?.id,value?.name);saveSettings();emit();return;}
  if(name==='profile-remove'){const id=value?.id;if(!(settings.profiles||[]).some(p=>p.id===id))return;const users=settings.spaces.filter(s=>s.profile===id).map(s=>s.id);
   const r=profilesLib.removeProfile(settings.profiles,settings.spaces,id);settings.profiles=r.profiles;settings.spaces=r.spaces;integrations?.forget('profiles',[{id}]);saveSettings();for(const sid of users)reopenSpace(sid);
   await eraseProfile(id);emit();return;}
  if(name==='space-intent'){const intent=spaceIntent;spaceIntent=null;return intent;}
  if(name==='space-customize'){const a=value?.anchor;spaceIntent={edit:space==='private'?homeSpace():space};return toolWindows.open('quick-spaces',a&&[a.x,a.y,a.left].every(Number.isFinite)?{x:a.x,y:a.y,left:a.left}:undefined);}
  if(name==='end-private'){await endPrivate();return {message:'Private session cleared. Saved downloads remain on disk.'};}
  if(name==='private-network'){if(space!=='private')throw Error('Open Private first.');for(const tab of tabs.filter(x=>x.space==='private'))dispose(tab);
   // The tabs on screen load again over the new connection, also when it couldn't be made and the page has to say so.
   try{await privateNetwork.setMode(value?.mode,value?.profile);}finally{if(space==='private'&&!quitting){for(const id of split?.ids||[activeId]){const shown=tabs.find(x=>x.id===id);if(shown?.space==='private'&&!shown.view)attach(shown);}layout();}emit();}return;}
  if(name==='pin-tab'){const target=tabs.find(x=>x.id===value);if(target&&inSpace(target,space)){target.pinned=!target.pinned;if(target.pinned){target.home=target.url;target.homeTitle=target.title;}else{delete target.home;delete target.homeTitle;target.parked=false;}persist();emit();feedback(target.pinned?'pinned':'unpinned');}return;}
  if(space==='private'&&name==='fill-password'&&!settings.privatePasswords)return {error:'Turn on Use Personal passwords in Private first.'};
  if(space==='private'&&['import-arc','save-password','import-passwords','import-apple-passwords','bookmark-current','save-bookmark','folder','folder-menu','folder-icon','rename-folder','remove-folder','bookmark-move','open-bookmark','bookmark-menu','bookmark-icon','bookmark-icon-file','extension','web-store','import-native','undo-import','undo-password-import','undo-card-import'].includes(name))return {error:'This action is available in Personal or Work.'};
  if(name==='undo-import')return undoImported('bookmarks');
  if(name==='undo-password-import')return undoImported('passwords');
  if(name==='undo-card-import')return undoImported('wallet').catch(error=>({error:error.message}));
  if(name==='import-native')return importNative();
  if(name==='agent-access-copy'){if(!agentAccess?.snapshot().on)return {error:'Turn on Agents first.'};const text=agentAccess.setup()[value==='codex'?'codex':value==='json'?'json':'claude'];clipboard.writeText(text);return {copied:true};}
  if(name==='agent-access-disconnect'){agentAccess?.disconnect(typeof value==='string'?value:'');emit();return;}
  if(name==='agent-access-new-key'){agentAccess?.newKey();emit();return;}
  if(name==='agent-access-forget'){settings.agentAllowed=[];saveSettings();agentAccess?.disconnect();emit();return;}
  if(name==='set-setting'&&value&&typeof value.key==='string'){const valid=setting(value.key,value.value);if(valid===undefined)throw Error('Invalid setting');settings[value.key]=valid;if(value.key==='theme')library.theme=valid;saveSettings();integrations?.settingChanged(value.key);if(value.key==='agentAccess')await applyAgentAccess();if(value.key==='autofillSuggestions')autofill?.dismiss();if(value.key==='privacyEverywhere')applyPrivacyEverywhere();if(['bypassNormal','bypassProfile','bypassSites'].includes(value.key))applyBypass();if(value.key==='language'){setupMenu();moodboard?.restyle();}if(value.key==='automaticUpdates')updater?.schedule(valid);if(['theme','material','tint','radius','reduceTransparency','highContrast','liquidGlass'].includes(value.key))applyAppearance();if(value.key==='pageZoom')for(const tab of tabs)tab.view?.webContents.setZoomFactor(valid);if(value.key==='trackpadGestures')for(const tab of tabs)applyPinch(tab.view?.webContents);layout();emit();if(value.key==='favoriteStyle')queueFavoriteThumbnail(t);return;}
  // Resizing the sidebar: the window shows a picture of the page at its real size, and only once that is painted the page
  // itself steps aside (cover-resize), so nothing blinks. A split stays live.
  if(name==='begin-resize'){const run=++resizeRun;if(!t?.view||split||overlay||t.pip)return null;const b=t.view.getBounds(),[w,h]=win.getContentSize(),image=await t.view.webContents.capturePage().catch(()=>null);
   return run!==resizeRun||!image||image.isEmpty()?null:{src:'data:image/jpeg;base64,'+image.toJPEG(90).toString('base64'),width:b.width,height:b.height,top:b.y,right:w-b.x-b.width,bottom:h-b.y-b.height};}
  if(name==='cover-resize'){if(resizeWidth===null)return;resizeCover=true;layout();return;}
  if(name==='resize-sidebar'&&typeof value==='number'){resizeWidth=setting('sidebarWidth',value);layout();return;}
  if(name==='finish-resize'){resizeRun++;resizeCover=false;if(resizeWidth!==null)settings.sidebarWidth=resizeWidth;resizeWidth=null;saveSettings();layout();emit();return;}
  if(name==='tab-reorder'&&value){const moved=tabs.find(x=>x.id===value.id),before=tabs.find(x=>x.id===value.beforeId);if(!moved||!inSpace(moved,space)||(before&&!inSpace(before,space)))return;if(before)moved.pinned=!!before.pinned;tabs.splice(0,tabs.length,...moveBefore(tabs,value.id,value.beforeId));require('./tab-groups.cjs').normalize(tabs);persist();emit();return;}
  if(name==='bookmark-move'&&value){const b=library.bookmarks.find(x=>x.id===value.id);if(!b)return;if(typeof value.favorite==='boolean')b.favorite=value.favorite;if(typeof value.folder==='string'&&(value.folder===''||library.folders.includes(value.folder))){b.folder=value.folder;b.favorite=false;}library.bookmarks=moveBefore(library.bookmarks,b.id,value.beforeId);saveLibrary();emit();return;}
  // Options pages open as tabs, as in Chrome; many expect chrome.tabs.getCurrent() and a full-size page.
  if(name==='extension'&&value?.command==='options'){const url=services.extensionPage(value.id,'options');toolWindows.closeAll();makeTab(url,true,space==='private'?homeSpace():space);return;}
  if(name==='extension'&&value){await services.extensionAction(value.command,value.id);return;}
  if(name==='side-panel-close'){if(sidePanels?.snapshot())sidePanels.close();else webPanels?.close();return;}
  if(name==='side-panel-resize'&&typeof value==='number'){if(sidePanels?.snapshot())sidePanels.resize(value);else webPanels?.resize(value);return;}
  if(name==='side-panel-finish-resize'){if(sidePanels?.snapshot())sidePanels.finishResize();else webPanels?.finishResize();return;}
  if(name==='web-panel'&&value&&typeof value==='object'){if(space==='private'||!webPanels)return;usedFeature('web-panels');return webPanelAction(value);}
  if(name==='screenshot'){return takeScreenshot(value?.full!==false);}
  if(name==='screenshot-show'&&typeof value==='string'){const dir=settings.downloadDirectory||app.getPath('downloads');if(path.dirname(value)===dir&&path.basename(value).startsWith('Prism Screenshot')&&fs.existsSync(value))shell.showItemInFolder(value);return;}
  if(name==='page-note-open'){const t=tabs.find(x=>x.id===activeId),T=text=>translate(settings.language,text);if(space==='private')return {error:T('Notes are off in Private.')};if(!pageTools.noteKey(t?.url||''))return {error:T('Notes can be added to web pages.')};win.webContents.send('open-panel','quick-note');return;}
  if(name==='page-note-get'){const t=tabs.find(x=>x.id===activeId);if(space==='private'||!t||!pageTools.noteKey(t.url||''))return null;noteOpen=t.url;const n=pageNotes().get(t.url);let site='';try{site=new URL(t.url).hostname.replace(/^www\./,'');}catch{}return {url:t.url,title:t.customTitle||t.title||'',site,text:n?.text||'',updated:n?.updated||0,count:pageNotes().list().length};}
  if(name==='page-note-save'&&value&&typeof value.url==='string'){// The last words of a note opened before switching to Private still belong to it.
   if(space==='private'&&value.url!==noteOpen)return;const had=pageNotes().has(value.url),t=tabs.find(x=>x.url===value.url);const n=pageNotes().set(value.url,{text:String(value.text||''),title:t?.customTitle||t?.title||''});if(had!==!!n)emit();return {updated:n?.updated||0};}
  if(name==='page-notes-list'){if(space==='private')return [];return pageNotes().list().slice(0,200).map(n=>({url:n.url,title:n.title,text:n.text.slice(0,240),updated:n.updated}));}
  if(name==='shortcut-set'&&value&&typeof value.id==='string'){settings.shortcuts=value.reset?shortcutKeys.reset(settings.shortcuts,value.id):shortcutKeys.assign(settings.shortcuts,value.id,String(value.accelerator??''));saveSettings();setupMenu();emit();return {shortcuts:settings.shortcuts};}
  if(name==='tab-sleep'){const t=tabs.find(x=>x.id===value&&x.space!=='private');const slept=await sleepTab(t,true);if(slept)emit();return {slept};}
  if(name==='shortcut-record'){shortcutRecording=!!value;return;}
  if(name==='shortcuts-reset'){settings.shortcuts={};saveSettings();setupMenu();emit();return;}
  if(name==='download'&&value?.command==='menu'){await downloadMenu(value.id);return;}
  if(name==='download'&&value){await (space==='private'?privateServices:services).downloadAction(value.command,value.id);return;}
  if(name==='download-directory'){await services.chooseDownloadDirectory();return;}
  if(name==='clear-previews'){services.clearImages();return {message:'Favorite images cleared from this Mac.'};}
  if(name==='restart'){persist();saveSettings();if(smoke)return;restartRequested=true;win.close();return;}
  if (name==='overlay') {if(value){autofill?.dismiss();if(htmlFullscreen)exitPageFullscreen();}overlay=!!value;layout();if(!overlay)queueFavoriteThumbnail(t);return {activeId};}
  if (name==='theme') {settings.theme=nativeTheme.shouldUseDarkColors?'light':'dark';library.theme=settings.theme;applyAppearance();saveSettings();saveLibrary();emit();return;}
  if (name==='suggest'&&typeof value==='string') {if(space==='private')return [];const query=value.trim().slice(0,200);if(!query)return [];// Same ranking as Beam (0.44): sites you use often and lately first, several words in any order.
   const visits=new Map(spaceHistory().map(h=>[h.url,h]));const rows=[...library.bookmarks.map(b=>({id:'b:'+b.id,kind:b.favorite?'favorite':'bookmark',title:b.title||b.url,detail:b.url,visits:Number(visits.get(b.url)?.visits)||0,visitedAt:visits.get(b.url)?.visitedAt})),...spaceHistory().map(h=>({id:'h:'+h.url,kind:'history',title:h.title||h.url,detail:h.url,visits:Number(h.visits)||1,visitedAt:h.visitedAt}))];
   const results=require('./command-bar.cjs').rank(query,rows,8).map(r=>({title:r.title,url:r.detail}));if(query.length>=2)preconnect(results[0]?.url||searchEngines.homeOf(settings.searchEngine));return results;}
  // Web apps in the Dock (0.45): the site in the tab becomes a small Mac app in ~/Applications and opens.
  if(name==='add-to-dock'){if(!/^https?:/i.test(t?.view?.webContents.getURL()||''))return {error:'Open a website first.'};if(space==='private')return {error:'Private pages can’t be added to the Dock.'};
   if(process.platform!=='darwin'&&!process.env.PRISM_WEB_APPS_ANY)return {error:'Web apps need macOS.'};
   try{const about=await require('./web-apps.cjs').describe(t.view.webContents,BrowserWindow);const made=await webApps.create(about);if(!smoke)await webApps.open(made).catch(()=>{});
    feedback('note',{message:'{name} is in your Applications folder. To keep it in the Dock, right-click its icon and choose Options → Keep in Dock.',name:made.name});return {ok:true,app:made};}
   catch(error){return {error:menuLabel('Couldn’t add this site to the Dock.')+' '+String(error?.message||'').slice(0,160)};}}
  // Lens window (0.46, ⌥⌘N): a small glass browser of its own; with an address it opens that page.
  if(name==='lens-window'){peek?.openWindow(typeof value==='string'?value:'',t?.space||space);return {ok:true};}
  // Tidy (0.46): old tabs of this space move to the Archive; one Undo brings them all back.
  if(name==='tidy'){const {tidyCandidates}=require('./archive.cjs');const found=tidyCandidates(tabs,{activeId,split:split?.ids,space:t?.space||space});let gone=[];
   // Only a page that answers and holds nothing typed is taken, and only while it is still one to tidy.
   const where=t?.space||space;for(const x of found){if(x.view&&await holdsInput(x.view.webContents)!==false)continue;gone.push(x);}
   {const still=new Set(tidyCandidates(tabs,{activeId,split:split?.ids,space:where}));gone=gone.filter(x=>still.has(x)&&!x.closing&&!x.pip);}
   if(!gone.length)return {message:menuLabel('Nothing to tidy: every tab here was used in the last half hour.')};
   const before=library.archive.slice();library.archive=addToArchive(library.archive,gone);for(const x of gone){dispose(x);tabSelection.remove(x.id);tabs.splice(tabs.indexOf(x),1);}saveLibrary();persist();emit();
   const back=gone.map(x=>({url:x.url,title:x.title,customTitle:x.customTitle,recovery:x.recovery,space:x.space})),had=new Set(before.map(e=>e.id)),now=new Set(library.archive.map(e=>e.id));offerUndo('Tidied {n} tabs',()=>{library.archive=[...(library.archive||[]).filter(e=>had.has(e.id)||!now.has(e.id)),...before.filter(e=>!now.has(e.id))].sort((a,b)=>b.at-a.at);for(const {url,space:home,...rest} of back)Object.assign(makeTab(url,false,home),rest);saveLibrary();persist();emit();},gone.length);return {ok:true,count:gone.length};}
  if(name==='tour'){if(win.isMinimized())win.restore();win.show();win.focus();feedback('tour');return {ok:true};}
  if(name==='reader-toggle'){if(!t?.view)return {error:'Open a page first.'};if(reader.isOn(t.id)){reader.close(t.id);return;}const result=await reader.open(t);if(result?.error)return {error:menuLabel(result.error)};layout();emit();return;}
  if (name==='bookmark-current'&&t?.url) {const existing=library.bookmarks.find(b=>b.url===t.url);if(existing)library.bookmarks=library.bookmarks.filter(b=>b.id!==existing.id);else library.bookmarks.push(bookmark({url:t.url,title:t.title}));saveLibrary();emit();feedback(existing?'bookmark-removed':'bookmarked');return;}
  if (name==='save-bookmark'&&value&&typeof value==='object') {const entry=bookmark(value);const index=library.bookmarks.findIndex(x=>x.id===entry.id);if(index>=0&&value.icon===undefined&&library.bookmarks[index].icon)entry.icon=library.bookmarks[index].icon;if(index<0)library.bookmarks.push(entry);else library.bookmarks[index]=entry;if(entry.folder&&!library.folders.includes(entry.folder))library.folders.push(entry.folder);saveLibrary();emit();return;}
  if (name==='folder'&&typeof value==='string'&&value.trim()) {const folder=value.trim().slice(0,200);if(!library.folders.includes(folder))library.folders.push(folder);saveLibrary();emit();return;}
  if(name==='folder-icon'){require('./folders.cjs').setFolderIcon(library,value?.folder,value?.icon);saveLibrary();emit();return;}
  if(name==='rename-folder'){renameFolder(library,value?.from,value?.to);saveLibrary();emit();return;}
  if(name==='remove-folder'){removeFolder(library,value);saveLibrary();emit();return;}
  if(name==='folder-menu'&&folderNames(library).includes(value)){Menu.buildFromTemplate(localizedMenu([
    {label:'Rename Folder…',click:()=>{overlay=true;layout();win.webContents.send('edit-bookmark',{kind:'folder',originalFolder:value,title:value});}},
    {label:'Change Symbol…',click:()=>win.webContents.send('edit-bookmark',{kind:'folder-symbol',folder:value})},
    {label:'Add Bookmark…',click:()=>{overlay=true;layout();win.webContents.send('edit-bookmark',{folder:value});}},
    {type:'separator'},{label:'Remove Folder, Keep Bookmarks',click:()=>{const before=sidebarEdit.snapshotLibrary(library);removeFolder(library,value);const after=sidebarEdit.snapshotLibrary(library);saveLibrary();emit();offerUndo('Folder removed',()=>{sidebarEdit.undoLibrary(library,before,after);saveLibrary();emit();});}},
    {label:'Delete Folder and Its Bookmarks',click:()=>{const before=sidebarEdit.snapshotLibrary(library);sidebarEdit.deleteFolderWithBookmarks(library,value);const after=sidebarEdit.snapshotLibrary(library);saveLibrary();emit();offerUndo('Folder deleted',()=>{sidebarEdit.undoLibrary(library,before,after);saveLibrary();emit();});}}
  ])).popup({window:win});return;}
  // Messages (messages-ui.js) that the sidebar can't show, because it is hidden, come up over the page instead.
  if(name==='message-show'&&value&&typeof value.text==='string'){messageWindow?.show({text:value.text.slice(0,300),button:String(value.button||'').slice(0,60)});return;}
  if(name==='message-hide'){messageWindow?.hide();return;}
  if (name==='arrive-next') {arrival.ask();return;}
  if (name==='arrive-landed') {arrival.landed(Number(value));return;}
  // A favorite opened from an empty tab takes that tab's place, so no spare "New tab" stays behind.
  if (name==='open-bookmark') {const b=library.bookmarks.find(b=>b.id===value);if(b){const from=t,target=favoriteTab(tabs,b,space)||makeTab(b.url,false);target.favoriteId=b.id;selectTab(target.id);
   if(from&&from!==target&&!from.url&&!from.view&&!from.pinned&&!from.favoriteId&&tabs.includes(from)){tabSelection.remove(from.id);tabs.splice(tabs.indexOf(from),1);emit();persist();}}return;}
  if(name==='bookmark-close-tab'){const b=library.bookmarks.find(b=>b.id===value);const open=b&&favoriteTab(tabs,b,space);if(open)await closeTab(open.id);return;}
  // Bookmark icons (0.59, src/bookmark-icons.js): a classic icon, a symbol, the site's own, or an image file resized to 64 px.
  if(name==='bookmark-icon'){const b=library.bookmarks.find(b=>b.id===value?.id);const icon=String(value?.icon??'');if(!b||!require('./library.cjs').bookmarkIcon(icon)&&icon!=='')return {error:'This icon can’t be used.'};if(icon)b.icon=icon;else delete b.icon;saveLibrary();emit();return {ok:true};}
  if(name==='bookmark-icon-file'){const b=library.bookmarks.find(b=>b.id===value);if(!b)return;const owner=BrowserWindow.getFocusedWindow()||win;const result=await dialog.showOpenDialog(owner,{title:menuLabel('Choose an icon'),properties:['openFile'],filters:[{name:'Images',extensions:['png','jpg','jpeg','gif','webp','heic','tiff','ico','icns','svg']}]});if(result.canceled||!result.filePaths[0])return;
   try{const file=result.filePaths[0];if(fs.statSync(file).size>20e6)throw Error('too big');let image=await nativeImage.createThumbnailFromPath(file,{width:128,height:128}).catch(()=>nativeImage.createFromPath(file));if(image.isEmpty())image=nativeImage.createFromPath(file);if(image.isEmpty())throw Error('empty');
    const {width,height}=image.getSize(),side=Math.min(width,height);image=image.crop({x:Math.floor((width-side)/2),y:Math.floor((height-side)/2),width:side,height:side}).resize({width:64,height:64,quality:'best'});
    b.icon=image.toDataURL();saveLibrary();emit();return {ok:true};}catch{return {error:'Prism couldn’t read that image.'};}}
  if(name==='bookmark-remove'){const b=library.bookmarks.find(b=>b.id===value);if(!b||space==='private')return;const before=sidebarEdit.snapshotLibrary(library);library.bookmarks=library.bookmarks.filter(x=>x.id!==b.id);const after=sidebarEdit.snapshotLibrary(library);saveLibrary();emit();offerUndo('Bookmark removed',()=>{sidebarEdit.undoLibrary(library,before,after);saveLibrary();emit();});return;}
  if (name==='bookmark-menu') {const b=library.bookmarks.find(b=>b.id===value);if(!b)return;const open=b.favorite&&favoriteTab(tabs,b,space);Menu.buildFromTemplate(localizedMenu([
    // A favorite stays in Favorites when its tab is closed; ⌘Z opens the tab again.
    ...homeRows(open),
    ...(open?[{label:'Close Tab',click:()=>closeTab(open.id)},{type:'separator'}]:[]),
    ...(isInstagramURL(b.url)?[{label:'Open in Instagram Mobile',click:()=>action('instagram-app-open')}]:[]),
    {label:b.favorite?'Remove from Favorites':'Add to Favorites',click:()=>{b.favorite=!b.favorite;saveLibrary();emit();}},
    {label:'Edit Bookmark…',click:()=>{overlay=true;layout();win.webContents.send('edit-bookmark',b);}},
    {label:'Change Icon…',click:()=>win.webContents.send('edit-bookmark',{kind:'bookmark-icon',id:b.id})},
    {label:'Move to Folder',submenu:[{label:'Pinned',click:()=>{b.folder='';b.favorite=false;saveLibrary();emit();}},...library.folders.map(folder=>({label:folder,click:()=>{b.folder=folder;b.favorite=false;saveLibrary();emit();}}))]},
    {type:'separator'},{label:'Remove Bookmark',click:()=>{const before=sidebarEdit.snapshotLibrary(library);library.bookmarks=library.bookmarks.filter(x=>x.id!==b.id);const after=sidebarEdit.snapshotLibrary(library);saveLibrary();emit();offerUndo('Bookmark removed',()=>{sidebarEdit.undoLibrary(library,before,after);saveLibrary();emit();});}}
  ])).popup({window:win});return;}
  if (name==='import-arc') return importArc();
  if (name==='fill-password') return passwords.fill(t,value&&typeof value==='object'&&typeof value.origin==='string'?{origin:value.origin,username:String(value.username||'')}:undefined);
  if(name==='save-password')return passwords.saveCurrent(t);
  if(name==='never-save-reset'){settings.neverSavePasswords=[];saveSettings();emit();return {message:'Prism will offer to save passwords on every site again.'};}
  if(name==='import-passwords')return passwords.importCSV();
  if(name==='export-passwords'){if(space==='private')return {error:'Password vault is disabled in Private.'};if(!await confirmOwner('export your saved passwords'))return {error:'Passwords not exported.'};const r=await passwords.exportCSV();if(r?.file)shell.showItemInFolder(r.file);return r;}
  if(name==='import-apple-passwords')return passwords.importApplePasswords();
  if(name==='apple-passwords'){const error=await shell.openPath('/System/Applications/Passwords.app');if(error)throw Error(error);return;}
  // Apple Passwords (0.47). Apple's iCloud Passwords extension fills and saves through Apple Passwords over native
  // messaging (native-messaging.cjs); this opens its Chrome Web Store page so it can be added to Prism.
  if(name==='icloud-passwords-extension'){makeTab('https://chromewebstore.google.com/detail/icloud-passwords/pejdijmoenmkgeppbflobdenhhabjlaj',true,space==='private'?homeSpace():space);return;}
  // Moving the vault into Apple Passwords: after Touch ID, the logins are written as a Passwords-format CSV in Downloads
  // (readable by you only), the Passwords app is opened with it, and the file is deleted ten minutes later or at quit.
  if(name==='move-to-apple-passwords'){if(space==='private')return {error:'Not available in Private.'};const entries=(await readVault())||[];if(!entries.length)return {message:'There are no saved passwords to move.'};
   if(!await confirmOwner(translate(settings.language,'move your passwords to Apple Passwords')))return;
   const {appleCSV}=require('./password-data.cjs'),csv='Prism Passwords for Apple Passwords.csv';let file='';
   // A new file every time: one that is already there is neither overwritten nor deleted.
   for(let i=1;!file;i++){const to=path.join(app.getPath('downloads'),i===1?csv:csv.replace('.csv',` ${i}.csv`));try{await fs.promises.writeFile(to,appleCSV(entries),{mode:0o600,flag:'wx'});file=to;}catch(error){if(error.code!=='EEXIST'||i>99)throw error;}}
   const wipe=()=>{try{fs.unlinkSync(file);}catch{}};const timer=setTimeout(wipe,10*60000);timer.unref?.();app.once('will-quit',wipe);
   if(!smoke)require('node:child_process').execFile('/usr/bin/open',['-a','Passwords',file],()=>{});
   if(!smoke){const answer=await dialog.showMessageBox(win,{type:'info',message:menuLabel('Finish in the Passwords app'),detail:menuLabel('In Passwords, choose File → Import Passwords… and pick “Prism Passwords for Apple Passwords.csv” in Downloads. The file holds readable passwords, so Prism deletes it in 10 minutes.').replace(csv,path.basename(file)),buttons:[menuLabel('Done'),menuLabel('Show in Finder')],defaultId:0});if(answer.response===1)shell.showItemInFolder(file);}
   return {message:menuLabel('{n} logins are ready to import into Apple Passwords.').replace('{n}',String(entries.length)),file};}
  if(name==='web-store'){makeTab('https://chromewebstore.google.com/');return;}
  if(name==='show-welcome'){win.show();win.focus();win.webContents.send('open-panel','welcome');return;}
  if(name==='panel-preview'){const view=t?.view;if(!view)return null;const image=await view.webContents.capturePage();if(t.view!==view||t.id!==activeId)return null;return image.isEmpty()?null:image.resize({width:Math.min(1600,image.getSize().width)}).toDataURL();}
  // The still that lies under the address suggestions (suggestions.js): the page as it is, at its own size.
  if(name==='page-still'){const view=t?.view;if(!view||split||t.arriving)return null;const image=await view.webContents.capturePage().catch(()=>null);if(!image||image.isEmpty()||t.view!==view||t.id!==activeId)return null;return {image:'data:image/jpeg;base64,'+image.toJPEG(88).toString('base64'),area:view.getBounds()};}
  if(name==='title-bar'){titleBarColors(value);return;}
  if(name==='open-tool'){autofill?.dismiss();if(htmlFullscreen)exitPageFullscreen();const a=value?.anchor;if(value?.section==='quick-extensions'&&a&&[a.x,a.y,a.left].every(Number.isFinite))toolbarAnchor={x:a.x,y:a.y,left:a.left};const opened=await toolWindows.open(value?.section||'appearance',a&&[a.x,a.y,a.left].every(Number.isFinite)?{x:a.x,y:a.y,left:a.left}:undefined);emit();return opened;}
  if(name==='close-tools'){toolWindows.closeAll();return;}
  if (name==='state') {emit(); return;}
  if (name==='new') {makeTab(); command('l');}
  if (name==='select' && Number.isInteger(value)) selectTab(value);
  if (name==='close' && Number.isInteger(value)) await closeTab(value);
  if(name==='restore-closed')return undoKey();
  // Search with a picture (0.37): a file you choose, or the image on the clipboard, goes to Google Lens in a new tab.
  // Electron 44's clipboard reads text only in the main process, so a pasted image arrives from Beam's own page (bytes).
  if(name==='image-search'){let image;if(value?.bytes instanceof Uint8Array&&value.bytes.length<20*1024*1024)image=nativeImage.createFromBuffer(Buffer.from(value.bytes));else{const pick=await dialog.showOpenDialog(win,{properties:['openFile'],filters:[{name:'Images',extensions:['png','jpg','jpeg','gif','webp','heic','tiff','bmp']}]});if(pick.canceled||!pick.filePaths[0])return;image=nativeImage.createFromPath(pick.filePaths[0]);}
   if(!image||image.isEmpty())return {error:'That image could not be read.'};const {width,height}=image.getSize();if(Math.max(width,height)>1600)image=image.resize(width>=height?{width:1600}:{height:1600});lensSearch(image.toPNG());return;}
  // The address field's own menu (0.37): Paste and Go, then the usual editing commands.
  if(name==='address-menu'){const text=(await readClipboardText()).trim().slice(0,8192),edit=require('./edit-menu.cjs').editItems({isEditable:true,editFlags:{canUndo:true,canRedo:true,canCut:true,canCopy:true,canPaste:!!text,canSelectAll:true}},{translate:menuLabel});
   Menu.buildFromTemplate([...(text?[{label:menuLabel(searchEngines.isSearchURL(normalizeAddress(text))?'Paste and Search':'Paste and Go'),click:()=>{const t=tabs.find(x=>x.id===activeId);if(t?.url)action('navigate',text);else{const url=normalizeAddress(text);if(url){makeTab(url,true,space);persist();}}}},{type:'separator'}]:[]),...edit]).popup({window:win});return;}
  if(name==='moving-from-arc'){const url=require('./arc-move.cjs').URL,target=space==='private'?homeSpace():space,open=tabs.find(t=>t.space===target&&t.url===url);if(open)selectTab(open.id);else{const t=makeTab(url,true,target);t.title=translate(settings.language,'Moving from Arc');}return;}
  // The Prism Handbook opens like Discover Prism, as a tab of its own. Its way in is the easter egg in Settings.
  if(name==='handbook'){const url=require('./handbook.cjs').URL,target=space==='private'?homeSpace():space,open=tabs.find(t=>t.space===target&&String(t.url||'').split('#')[0]===url);if(open)selectTab(open.id);else{const t=makeTab(url,true,target);t.title=translate(settings.language,'Prism Handbook');}return;}
  if(name==='handbook-words')return {label:translate(settings.language,'Open the Prism Handbook'),words:translate(settings.language,'Oh. You found me.')};
  if(name==='discover'){const url=require('./discover.cjs').URL,target=space==='private'?homeSpace():space,open=tabs.find(t=>t.space===target&&t.url===url);if(open)selectTab(open.id);else{const t=makeTab(url,true,target);t.title=translate(settings.language,'Discover Prism');}return;}
  // Tips (tips.js): Try runs the feature; a tip seen is never shown again, and the next one waits a while.
  if(name==='feature-run'){if(!TIP_COMMANDS.includes(value))throw Error('Unknown feature');if(value==='make-default')return action('make-default-browser');if(value==='move-app'){try{return {ok:!smoke&&app.moveToApplicationsFolder()};}catch(error){return {error:String(error?.message||error)};}}return {ok:runFeature(value)};}
  if(name==='first-thing-used'){usedFeature(String(value||''));return;}
  if(name==='first-thing-run'){const key=String(value||'');if(space==='private'||!settings.firstThings.includes(key))return;
   if(key==='translate'||key==='reading-list'){const r=await action(key==='translate'?'translate-toggle':'reading-add');if(r?.error)feedback('note',{message:r.error});else usedFeature(key);return;}
   // What can't run here (no page, no song) is explained instead: Discover Prism shows every feature with its key.
   const run=Object.hasOwn(firstThings.RUN,key)?firstThings.RUN[key]:'';if(!run||!runFeature(run))return action('discover');usedCommand(run);return;}
  if(name==='first-things-end'){settings.firstThings=[];settings.firstDone=[];settings.firstAt=0;saveSettings();emit();return;}
  if(name==='tip-seen'){const id=String(value||'');if(!/^[a-z-]{1,24}$/.test(id))throw Error('Invalid tip');settings.tipsSeen=[...new Set([...(settings.tipsSeen||[]),id])].slice(-40);settings.tipsAt=Date.now();saveSettings();emit();return;}
  if(name==='release-notes'){const url=require('./release-notes.cjs').URL,target=space==='private'?homeSpace():space,open=tabs.find(t=>t.space===target&&t.url===url);if(open)selectTab(open.id);else{const t=makeTab(url,true,target);t.title=translate(settings.language,'Release notes');}return;}
  // Pointing at a sleeping tab starts waking it (0.33.2), so it is usually ready by the time the click lands; never in
  // Private, for a closed pinned tab, or while macOS is short of memory.
  if(name==='tab-warm'&&Number.isInteger(value)){const target=tabs.find(x=>x.id===value&&inSpace(x,space));if(!target||target.view||!target.url||target.parked||target.space==='private'||Date.now()-warmedAt<400)return;if(settings.leanMemory&&await memoryManager?.underPressure())return;
   if(quitting||!win||!tabs.includes(target)||target.view||target.parked||target.closing||!inSpace(target,space))return;warmedAt=Date.now();target.lastUsed=Date.now();
   // The extension layer makes a new tab active when it does not know the front one; keep the front tab in front.
   warming=target;try{attach(target);}finally{warming=null;}const front=tabs.find(x=>x.id===activeId);if(front?.view?.inExtensions)extensionApi?.selectTab(front.view.webContents);emit();return;}
  // The pointer rests on a tab in the sidebar: its picture beside it. Reaching the sidebar at all refreshes the page's own.
  if(name==='tab-preview'){if(!value){tabPictures?.hidePreview();return;}if(value.id===undefined){const front=tabs.find(x=>x.id===activeId);if(front&&!power.saving)tabPictures?.take(front).catch(()=>{});return;}
   const target=tabs.find(x=>x.id===value.id&&inSpace(x,space));if(!target||target.id===activeId||toolWindows?.visible())return;tabPictures?.preview(target,value.anchor);return;}
  if(name==='haptic'){haptic();return;}
  // The prism's tick (prism-tick.js) is an interface sound: it stays quiet when macOS's own are off.
  if(name==='interface-sounds'){try{return !isMac||systemPreferences.getUserDefault('com.apple.sound.uiaudio.enabled','string')!=='0';}catch{return true;}}
  if(name==='tab-carry'){const target=value&&tabs.find(x=>x.id===value.id&&inSpace(x,space));if(target&&/^https?:/i.test(target.url||''))tabPictures?.carry(target,()=>screen.getCursorScreenPoint());else tabPictures?.drop();return;}
  if(name==='tab-to-lens'&&value){const target=tabs.find(x=>x.id===value.id&&inSpace(x,space));if(!target)return;if(!/^https?:/i.test(target.url||''))return {error:'Open a page first.'};await tabToLens(target);return;}
  // A link or picture dragged from a page (or another app) onto the tabs: it opens there, behind the page you are on.
  if(name==='tab-drop'&&typeof value?.url==='string'){const url=cleanURL(value.url);if(!url)return;const front=tabs.find(x=>x.id===activeId),before=tabs.find(x=>x.id===value.beforeId&&inSpace(x,space)&&!x.pinned);
   if(!front?.url){makeTab(url,true,space);}else{const made=openInBackground(url,front);made.openedBy=undefined;tabs.splice(tabs.indexOf(made),1);let at=before?tabs.indexOf(before):tabs.length;tabs.splice(at,0,made);if(before?.group&&tabs[at-1]?.group===before.group)Object.assign(made,{group:before.group,groupName:before.groupName,groupColor:before.groupColor});}
   require('./tab-groups.cjs').normalize(tabs);persist();emit();return {ok:true};}
  // A pinned tab (or a favorite's) that wandered off: back to the page it was pinned with, or that page becomes this one.
  if((name==='pin-back'||name==='pin-here')&&value){const target=tabs.find(x=>x.id===value.id&&inSpace(x,space)),home=target&&pinnedHome(target);if(!home)return;
   if(name==='pin-back'){selectTab(target.id);if(target.view)target.view.webContents.loadURL(home).catch(()=>{});else{target.url=home;target.recovery=null;attach(target);}emit();persist();return;}
   const b=target.favoriteId&&library.bookmarks.find(x=>x.id===target.favoriteId),was=b?{url:b.url}:{home:target.home,homeTitle:target.homeTitle};if(b){b.url=target.url;saveLibrary();}else{target.home=target.url;target.homeTitle=target.title;}persist();emit();
   offerUndo('This page is pinned now',()=>{if(b){b.url=was.url;saveLibrary();}else Object.assign(target,was);persist();emit();});return;}
  if(name==='tab-park'&&Number.isInteger(value)){const target=tabs.find(x=>x.id===value&&inSpace(x,space));if(!target)return;if(target.pinned&&!target.parked)await parkTab(target);else await closeTab(target.id);return;}
  if (name==='navigate' && typeof value==='string' && value.length<8192) {
    const url=normalizeAddress(value); if (!url) return {error:'Use an HTTP or HTTPS address, or enter a search.'};
    {const to=homeOf(url,t?.space||space);if(to&&siteOf(url)!==siteOf(t?.url||'')){const blank=t&&!t.url?t:null;await openInHome(url,to);if(blank&&tabs.includes(blank)&&blank.id!==activeId)await closeTab(blank.id);return;}}
    if(opensNewFavoriteTab(t,library.bookmarks.find(b=>b.id===t?.favoriteId),url)){makeTab(url,true,t.space);persist();return;}
    if(!t){makeTab(url,true,space);persist();return;}
    if (t) {t.url=url;t.error=''; if(t.view&&crossesKept(t,url,t.kept)){dispose(t);attach(t);}else if (t.view)t.view.webContents.loadURL(url).catch(()=>{});else attach(t);emit();persist();}
  }
  if (name==='back' && t?.view?.webContents.navigationHistory.canGoBack()) t.view.webContents.navigationHistory.goBack();
  if (name==='forward' && t?.view?.webContents.navigationHistory.canGoForward()) t.view.webContents.navigationHistory.goForward();
  if (name==='reload') {if(t?.view)t.view.webContents.reload();else if(t)attach(t);}
  if (name==='protect') {const target=Number.isInteger(value)?tabs.find(x=>x.id===value&&inSpace(x,space)):t;return {keepAwake:toggleKeepAwake(target)};}
  if (name==='sleep') {let count=0; for (const tab of [...tabs]) if(await sleepTab(tab,true))count++;return {message:count ? `${count} background tab${count===1?'':'s'} put to sleep.` : 'No eligible background tabs. Playing media, edited forms, and protected tabs stay awake.'};}
}
async function importBookmarks(items,source){
 const merged=mergeBookmarks(library.bookmarks,items);
 const choice=await dialog.showMessageBox(win,{message:'Import '+source+' bookmarks?',detail:merged.added+' new bookmarks from '+items.length+' entries. Existing logins and sessions are kept. Cache is rebuilt by Chromium.',buttons:['Cancel','Import'],defaultId:0,cancelId:0});
 if(choice.response!==1)return;
 const next={...library,bookmarks:merged.bookmarks,folders:[...new Set([...library.folders,...items.map(b=>b.folder).filter(Boolean)])],importReport:{source,bookmarks:merged.added,completedAt:new Date().toISOString()}};
 await commitWithUndo({...importStore('bookmarks'),next});emit();
 return {message:'Imported '+merged.added+' bookmarks. Undo is available in Settings → Imports.'};
}
// One-click import from Chrome, Arc, Safari, Brave or Edge (0.42; Settings → Imports and the welcome guide): bookmarks,
// passwords and history in one confirmation. browser-migrate.cjs reads private copies of the browser's files. Logins
// Prism already has are kept, bookmarks and history merge into the library, and each part has its own Undo.
// Tests never read the real browsers: the smoke profile uses PRISM_IMPORT_HOME or an empty folder.
const importHome=()=>smoke?process.env.PRISM_IMPORT_HOME||path.join(app.getPath('temp'),'prism-import-none'):require('node:os').homedir();
const importIcons=new Map();
// Browser app icons for Imports (0.63). The app found next to the profile is used first; otherwise Spotlight finds the
// app by its bundle id wherever it is installed. On the Mac a 96 px Quick Look thumbnail gives the full-quality icon
// (getFileIcon is 32 px at most there); getFileIcon is the fallback.
const BROWSER_BUNDLES={chrome:'com.google.Chrome',arc:'company.thebrowser.Browser',brave:'com.brave.Browser',edge:'com.microsoft.edgemac',dia:'company.thebrowser.dia',atlas:'com.openai.atlas',helium:'net.imput.helium','opera-gx':'com.operasoftware.OperaGX',opera:'com.operasoftware.Opera',vivaldi:'com.vivaldi.Vivaldi',safari:'com.apple.Safari',...Object.fromEntries(require('./firefox-import.cjs').GECKO.map(b=>[b[0],b[4]]))};
function findBrowserApp(id){const bundle=BROWSER_BUNDLES[id];if(!bundle||process.platform!=='darwin'||smoke)return Promise.resolve(null);
 return new Promise(resolve=>require('node:child_process').execFile('/usr/bin/mdfind',['kMDItemCFBundleIdentifier == "'+bundle+'"'],{timeout:3000},(error,out)=>resolve(error?null:String(out).split('\n').find(line=>line.endsWith('.app')&&!line.includes('/Library/Caches/'))||null)));}
async function browserIcon(id,appPath){const key=id+'|'+(appPath||'');if(importIcons.has(key))return importIcons.get(key);
 const task=(async()=>{const file=appPath||await findBrowserApp(id);if(!file)return webBrowserIcon(id);
  if(process.platform==='darwin')try{const image=await nativeImage.createThumbnailFromPath(file,{width:96,height:96});if(!image.isEmpty())return image.toDataURL();}catch{}
  return app.getFileIcon(file,{size:'normal'}).then(image=>image.isEmpty()?null:image.toDataURL()).catch(()=>null);})();
 importIcons.set(key,task);const icon=await task;if(!icon)importIcons.delete(key);return icon;}
// A browser that isn't on this Mac still shows its own icon in Imports: the one its download page declares, kept in
// import-icons.json so it is fetched once. Tests stay offline unless PRISM_TEST_WEB_ICONS is set.
const BROWSER_PAGES={chrome:'https://www.google.com/chrome/',arc:'https://arc.net/',brave:'https://brave.com/',edge:'https://www.microsoft.com/en-us/edge',dia:'https://www.diabrowser.com/',atlas:'https://chatgpt.com/atlas',helium:'https://helium.computer/','opera-gx':'https://www.opera.com/gx',opera:'https://www.opera.com/',vivaldi:'https://vivaldi.com/',safari:'https://www.apple.com/safari/',...Object.fromEntries(require('./firefox-import.cjs').GECKO.map(b=>[b[0],b[5]]))};
let webIcons=null;const webIconsFile=()=>path.join(app.getPath('userData'),'import-icons.json');
async function webBrowserIcon(id){const page=BROWSER_PAGES[id];if(!page||(smoke&&!process.env.PRISM_TEST_WEB_ICONS)||!services?.pageIcon)return null;
 webIcons??=(()=>{try{return JSON.parse(fs.readFileSync(webIconsFile(),'utf8'));}catch{return {};}})();
 const kept=webIcons[id];if(kept?.icon)return kept.icon;if(kept&&Date.now()-kept.at<86400000)return null;
 const icon=await services.pageIcon(page);webIcons[id]={icon:icon||null,at:Date.now()};
 try{fs.writeFileSync(webIconsFile(),JSON.stringify(webIcons));}catch{}return icon;}
async function importSources(){
 if(space==='private')return [];
 const sources=migrate.detect({home:importHome(),...(smoke?{applications:[]}:{})});
 await Promise.all(sources.map(async source=>{source.icon=await browserIcon(source.id,source.app);}));
 // The browser links open in today is the one a person most likely comes from: it stands first, and setup lights its button.
 let mine='';if(isMac&&!smoke)try{mine=(await app.getApplicationInfoForProtocol('https://')).path||'';}catch{}
 const own=sources.findIndex(s=>s.app&&mine&&path.basename(s.app)===path.basename(mine));if(own>0)sources.unshift(...sources.splice(own,1));
 return sources.map(({app:_,...source},i)=>({...source,lead:i===0,historyOff:!!settings.privacyEverywhere}));
}
async function importBrowser(value={}){
 if(space==='private')return {error:'Import in Personal or Work.'};if(importing)return {error:'An import is already running.'};
 importing=true;emit();
 try{
  const source=migrate.detect({home:importHome(),applications:[]}).find(b=>b.id===value?.browser);if(!source)throw Error('That browser wasn’t found on this Mac.');
  const profile=source.profiles.find(p=>p.id===value.profile)||source.profiles[0];
  const kinds={bookmarks:value.bookmarks!==false&&profile.bookmarks,passwords:value.passwords!==false&&profile.passwords,history:value.history!==false&&profile.history&&!settings.privacyEverywhere,cards:value.cards===true&&!!profile.cards,addresses:value.cards===true&&!!profile.addresses};
  if(!kinds.bookmarks&&!kinds.passwords&&!kinds.history&&!kinds.cards)return {error:'Choose what to import.'};
  const data=await migrate.collect({browser:source.id,profile:profile.id,kinds,home:importHome()});
  const bookmarks=mergeBookmarks(library.bookmarks,data.bookmarks),history=migrate.mergeHistory(library.history,data.history);
  const logins=data.logins.filter(row=>String(row.origin_url).startsWith('https://'));
  const label=source.name+(source.profiles.length>1?' · '+profile.name:'');
  const count=(n,one,many)=>n.toLocaleString('en-US')+' '+(n===1?one:many);
  const contactsPreview=data.addresses.length?wallet.mergeAddresses(data.addresses,source.name):{added:0};
  const lines=[bookmarks.added&&count(bookmarks.added,'new bookmark','new bookmarks'),logins.length&&count(logins.length,'saved password','saved passwords'),data.cards.length&&count(data.cards.length,'payment card','payment cards'),contactsPreview.added&&count(contactsPreview.added,'contact','contacts'),history.added&&count(history.added,'page','pages')+' from history'].filter(Boolean);
  // Firefox (0.70): a Primary Password keeps its passwords out of reach; everything else still comes over.
  const locked=data.locked?'\n\n'+source.name+'’s passwords are locked with a Primary Password. To bring them too, turn it off in '+source.name+' → Settings → Privacy & Security, then import again.':'';
  if(!lines.length)return {message:data.locked?source.name+'’s passwords are locked with a Primary Password. Turn it off in '+source.name+' → Settings → Privacy & Security, then import again.':'Everything from '+label+' is already in Prism.'};
  const choice=await dialog.showMessageBox(win,{type:'question',message:'Import from '+label+'?',detail:lines.join('\n')+((logins.length||data.cards.length)&&!migrate.isGecko(source.id)?'\n\nmacOS will ask to let Prism read '+source.name+'’s passwords and cards. What you’ve already saved in Prism is kept.':'')+locked+'\n\nNothing in '+source.name+' changes. You can undo this in Settings → Imports.',buttons:['Cancel','Import'],defaultId:1,cancelId:0});
  if(choice.response!==1)return {message:'Import canceled. Nothing changed.'};
  let added=0,cardsAdded=0,contactsAdded=0;
  // One Keychain request covers passwords and cards; the key is wiped once both are decrypted.
  let decrypted={credentials:[]},cards={cards:[]};
  if(logins.length&&migrate.isGecko(source.id))decrypted=migrate.geckoDecrypt({browser:source.id,profile:profile.id,rows:logins,home:importHome()});
  else if(logins.length||data.cards.length){const key=await migrate.keychainKey(source.id);try{if(logins.length)decrypted=migrate.decryptLogins(logins,key);if(data.cards.length)cards=migrate.decryptCards(data.cards,key);}finally{key.fill(0);}}
  if(cards.cards.length||contactsPreview.added){const c=wallet.mergeCards(cards.cards,source.name),a=wallet.mergeAddresses(data.addresses,source.name);cardsAdded=c.added;contactsAdded=a.added;if(c.added||c.updated||a.added)await commitWithUndo({...importStore('wallet'),next:{cards:c.next,addresses:a.next}});}
  if(logins.length){
   const merged=migrate.addCredentials(await readVault(),decrypted.credentials);added=merged.added;
   if(added){await commitWithUndo({...importStore('passwords'),next:merged.entries});try{await passwords.list();}catch{}}
  }
  if(bookmarks.added||history.added){
   const next={...library,bookmarks:bookmarks.bookmarks,history:history.history,folders:[...new Set([...library.folders,...data.bookmarks.map(b=>b.folder).filter(Boolean)])],importReport:{source:label,bookmarks:bookmarks.added,passwords:added,history:history.added,completedAt:new Date().toISOString()}};
   await commitWithUndo({...importStore('bookmarks'),next});if(source.id==='arc'&&!smoke)services.importArcIcons(library.bookmarks);warmFavoriteIcons();
  }
  const done=[bookmarks.added&&count(bookmarks.added,'bookmark','bookmarks'),added&&count(added,'password','passwords'),cardsAdded&&count(cardsAdded,'card','cards'),contactsAdded&&count(contactsAdded,'contact','contacts'),history.added&&count(history.added,'history page','history pages')].filter(Boolean);
  return {message:done.length?'Imported '+done.join(', ')+' from '+source.name+'.':'Your '+source.name+' data is already in Prism.',imported:{bookmarks:bookmarks.added,passwords:added,cards:cardsAdded,contacts:contactsAdded,history:history.added}};
 }catch(error){return {error:error.message,...(error.needsAccess?{needsAccess:true}:{})};}
 finally{importing=false;emit();}
}
async function importArc(){return importBrowser({browser:'arc'});}
// Google refuses sign-in inside Electron-based browsers (src/google-signin.cjs). When its "Couldn't sign you in" page
// shows up, or from File → Import From → Google Sign-in…, Prism offers to bring the Google sign-in the person already
// has in Chrome, Arc or another Chromium browser, or to open Google in Safari.
let googleOffer=0;
async function offerGoogleSignin(t,manual=false){
 if(smoke||space==='private'||(!manual&&Date.now()-googleOffer<15000))return;googleOffer=Date.now();
 let found=[];try{found=(await googleSignin.sources(importHome())).slice(0,2);}catch{}
 const wc=t?.view?.webContents&&!t.view.webContents.isDestroyed()?t.view.webContents:null;
 const detail=found.length?'Google blocks sign-in inside browsers built on Electron, like Prism. You can bring over the Google sign-in you already have in '+found.map(f=>f.label).join(' or ')+'. Prism copies only Google’s sign-in cookies, after macOS asks to let Prism read that browser’s key. Nothing in that browser changes.':
  'Google blocks sign-in inside browsers built on Electron, like Prism. Sign in to Google in Chrome, Arc or another Chromium browser on this Mac, then choose File → Import From → Google Sign-in… to bring it over.';
 const buttons=['Not Now','Open in Safari',...found.map(f=>'Use '+f.label)];
 const choice=await dialog.showMessageBox(win,{type:'info',message:'Google doesn’t allow signing in here',detail,buttons,defaultId:found.length?2:1,cancelId:0});
 if(choice.response===1){const target=wc&&googleSignin.isRejected(wc.getURL())?'https://accounts.google.com/':wc?.getURL()||'https://accounts.google.com/';require('node:child_process').execFile('/usr/bin/open',['-a','Safari',/^https:/.test(target)?target:'https://accounts.google.com/'],()=>{});return;}
 const pick=found[choice.response-2];if(!pick)return;
 try{
  const ses=wc?.session||session.fromPartition(browserPartition);const result=await googleSignin.bring({browser:pick.browser,profile:pick.profile,ses,home:importHome()});
  if(wc&&!wc.isDestroyed()){// Back to the page that asked for sign-in, else Google's account page.
   const entries=wc.navigationHistory.getAllEntries().map(e=>e.url).filter(u=>{try{return /^https:/.test(u)&&new URL(u).hostname!=='accounts.google.com';}catch{return false;}});
   wc.loadURL(entries.at(-1)||'https://myaccount.google.com/').catch(()=>{});}
  else makeTab('https://myaccount.google.com/',true,space);
  feedback('note',{message:result.cookies?'Signed in to Google with your '+pick.label+' sign-in.':'Nothing was brought over from '+pick.label+'.'});
 }catch(error){feedback('note',{message:/Keychain|password key/i.test(error.message)?'Prism couldn’t read '+pick.name+'’s key. Choose Allow when macOS asks, then try again.':error.message});}
}
// Apple locks the Apple Account when it is signed in to from Prism, while Safari signs in fine (src/apple-signin.cjs).
// When Apple's sign-in frame opens, or from File → Import From → Apple Sign-In from Safari…, Prism offers to bring the
// Apple sign-in from Safari instead of typing the password here. Asked at most once a minute unless chosen from the menu.
let appleOffer=0;
async function offerAppleSignin(t,manual=false){
 if(smoke||t?.space==='private'||(!manual&&Date.now()-appleOffer<60000))return;appleOffer=Date.now();
 const wc=t?.view?.webContents&&!t.view.webContents.isDestroyed()?t.view.webContents:null;
 const choice=await dialog.showMessageBox(win,{type:'info',message:'Sign in to Apple with Safari',detail:'Apple can lock your Apple Account when you sign in from a browser built on Electron, like Prism. Sign in at music.apple.com in Safari, then bring that sign-in here. Prism copies only Apple’s cookies from Safari. Nothing in Safari changes.',buttons:['Not Now','Open in Safari','Use Safari’s Sign-in'],defaultId:2,cancelId:0});
 if(choice.response===1){require('node:child_process').execFile('/usr/bin/open',['-a','Safari','https://music.apple.com/'],()=>{});return;}
 if(choice.response!==2)return;
 try{
  const ses=wc?.session||session.fromPartition(browserPartition);const result=await appleSignin.bring({ses,home:importHome()});
  if(wc&&!wc.isDestroyed()){let back='https://music.apple.com/';try{const u=new URL(wc.getURL());if(u.protocol==='https:'&&!appleSignin.isSignInFrame(u.href))back=u.href;}catch{}wc.loadURL(back).catch(()=>{});}
  else makeTab('https://music.apple.com/',true,space);
  feedback('note',{message:result.cookies?'Signed in to Apple with your Safari sign-in.':'Nothing was brought over from Safari.'});
 }catch(error){
  // No Full Disk Access (macOS may not even list Prism there): ask Safari's own music.apple.com tab instead.
  if(error.needsAccess){try{const r=await appleFromSafariTab(t);feedback('note',{message:r.storage||r.cookies?'Signed in to Apple Music with your Safari sign-in.':'Nothing was brought over from Safari.'});}
   catch(tabError){feedback('note',{message:tabError.message});}return;}
  feedback('note',{message:error.message});}
}
// Reads Safari's open music.apple.com tab (apple-signin.cjs readSafariTab) and puts it into a Prism tab on music.apple.com.
async function appleFromSafariTab(t){
 const data=await appleSignin.readSafariTab();
 let tab=t?.view?.webContents&&!t.view.webContents.isDestroyed()?t:null;
 const onMusic=wc=>{try{return new URL(wc.getURL()).hostname==='music.apple.com';}catch{return false;}};
 if(!tab)tab=makeTab('https://music.apple.com/',true,space)||tabs.find(x=>x.id===activeId);
 const wc=tab?.view?.webContents;if(!wc||wc.isDestroyed())throw Error('Open music.apple.com in Prism and try again.');
 if(!onMusic(wc)||wc.isLoading()){await new Promise(resolve=>{const done=()=>{clearTimeout(timer);resolve();};const timer=setTimeout(done,15000);wc.once('did-finish-load',done);if(!onMusic(wc))wc.loadURL('https://music.apple.com/').catch(()=>{});});}
 if(!onMusic(wc))throw Error('Open music.apple.com in Prism and try again.');
 const result=await appleSignin.applySafariTab({ses:wc.session,wc,data});wc.reload();return result;
}
async function importNative(){
 const file=path.join(app.getPath('appData'),'Prism Native Preview','session-v2.json');
 const document=JSON.parse(fs.readFileSync(file,'utf8'));
 const items=(document.favorites||[]).filter(b=>b.space!=='private'&&b.space!=='privateSpace'&&webURL(b.url)).map(b=>bookmark({id:'native:'+b.id,url:b.url,title:b.title,favorite:b.isFavorite!==false,folder:[b.sourceSpace,b.folder].filter(Boolean).join(' / ')}));
 return importBookmarks(items,'Native Preview');
}
function setupPrivate(){
 privateSession=session.fromPartition('private-'+randomUUID(),{cache:false});registerGestures(privateSession);blocker?.bind(privateSession,true);guardCookies(privateSession);
 privateSession.setPermissionRequestHandler((wc,p,cb,d)=>{if(openWithoutPrompt.has(p)){cb(true);return;}if(p==='openExternal'){cb(false);if(d?.externalURL)openExternalLink(wc,d.externalURL,true);return;}cb(p==='fullscreen'&&allowFullscreen(wc));});privateSession.setPermissionCheckHandler((wc,p)=>openWithoutPrompt.has(p)||p==='fullscreen'&&allowFullscreen(wc));shareScreen(privateSession);
 privateNetwork=new PrivateNetwork({session:privateSession,pidFile:path.join(app.getPath('userData'),'tpws-private.pid'),changed:()=>{emit();syncKeptProxy();},helper:tpwsHelper,filter:details=>blocker.decide(details,true),secureDns:on=>{dnsWants.private=on;syncDns();}});
 privateServices=createServices({app,ses:privateSession,window:()=>win,settings,saveSettings,emit,smoke:true,privateMode:true});{const own=privateSession;privateServices.setSongRetry(d=>saveAgain(d,own,true));}privateSession.on('will-download',(_e,_item,wc)=>{try{if(wc)downloadStarted(wc);}catch{}});
}
// Private sites that stay signed in (0.63): one lasting session for every chosen site, kept apart from Personal, Work
// and ordinary Private tabs. Its requests wait for Private's connection (the bypass, or Direct) and follow its proxy.
function keptSession(){
 if(keptPrivate)return keptPrivate;
 const ses=keptPrivate=session.fromPartition(require('./private-keep.cjs').PARTITION);registerGestures(ses);blocker?.bind(ses,true);guardCookies(ses);
 ses.setPermissionRequestHandler((wc,p,cb,d)=>{if(openWithoutPrompt.has(p)){cb(true);return;}if(p==='openExternal'){cb(false);if(d?.externalURL)openExternalLink(wc,d.externalURL,true);return;}cb(p==='fullscreen'&&allowFullscreen(wc));});ses.setPermissionCheckHandler((wc,p)=>openWithoutPrompt.has(p)||p==='fullscreen'&&allowFullscreen(wc));shareScreen(ses);
 ses.on('will-download',(_e,_item,wc)=>{try{if(wc)downloadStarted(wc);}catch{}});ses.on('will-download',(...args)=>privateServices?.onDownload?.(...args));
 ses.webRequest.onBeforeRequest((details,callback)=>{const verdict=blocker.decide(details,true);if(verdict===true||verdict?.cancel||verdict?.redirectURL){if(verdict?.delay){setTimeout(()=>callback({cancel:true}),verdict.delay).unref?.();return;}callback(verdict===true?{cancel:true}:verdict);return;}try{if(keptOrigins.size<2000)keptOrigins.add(new URL(details.url).origin);}catch{}keptReady().then(()=>callback({}),()=>callback({cancel:true}));});
 return ses;
}
function syncKeptProxy(){const network=privateNetwork,st=network?.state;if(!keptPrivate||!st)return keptProxying;const config=st.mode==='direct'?{mode:'direct'}:network.port?network.proxy(network.port):null;if(!config)return keptProxying;const key=JSON.stringify(config);if(key===keptProxy)return keptProxying;keptProxy=key;
 keptProxying=keptPrivate.setProxy(config).then(()=>keptPrivate.closeAllConnections()).catch(()=>{keptProxy='';});return keptProxying;}
async function keptReady(){const network=privateNetwork;await network.ensureStarted();await syncKeptProxy();if(network.state.mode!=='direct'&&network.state.status!=='active')throw Error(network.state.message||'Private requests are blocked.');}
const crossesKept=(t,url,kept)=>t.space==='private'&&/^https?:/i.test(url||'')&&privateKeep.keeps(url)!==!!kept;
// A Private tab that moves onto or off a chosen site reopens in the other session.
function moveKept(t,url,view=t.view){setImmediate(()=>{if(!view||t.view!==view||!tabs.includes(t))return;t.url=url;t.error='';dispose(t);attach(t);emit();persist();});}
async function keptChanged(site,on,domains){
 const closing=[];
 for(const t of tabs)if(t.space==='private'&&t.view&&!t.view.webContents.isDestroyed()){const wc=t.view.webContents,url=wc.getURL()||t.url;if(crossesKept(t,url,t.kept)){if(t.kept)closing.push(new Promise(resolve=>{wc.once('destroyed',resolve);setTimeout(resolve,3000);}));moveKept(t,url);}}
 emit();if(on||!keptPrivate)return;
 // The pages it kept must be gone first, or they write their storage back after it is erased.
 await Promise.all(closing);await new Promise(resolve=>setTimeout(resolve,300));
 // Forgetting a site erases what it kept: its cookies (any subdomain) and its storage.
 const {within}=require('./site-bypass.cjs');
 for(const c of await keptPrivate.cookies.get({}).catch(()=>[]))if(within(String(c.domain||'').replace(/^\./,''),domains))await keptPrivate.cookies.remove((c.secure?'https://':'http://')+String(c.domain).replace(/^\./,'')+(c.path||'/'),c.name).catch(()=>{});
 const {hostOf}=require('./private-keep.cjs'),origins=new Set(domains.flatMap(d=>['https://'+d,'https://www.'+d]));for(const o of keptOrigins)if(within(hostOf(o),domains))origins.add(o);
 for(const origin of origins)await keptPrivate.clearStorageData({origin}).catch(()=>{});
 if(!privateKeep.sites().length){await keptPrivate.clearStorageData().catch(()=>{});await keptPrivate.clearCache().catch(()=>{});}
}
async function endPrivate(){
 if(privateNetwork?.busy)throw Error('Wait for the Private network change to finish.');
 if(instagramApp?.isPrivate())instagramApp.close();
 peek?.closeSpace('private');for(const popup of [...privatePopups])if(!popup.isDestroyed())popup.destroy();
 for(const tab of tabs.filter(t=>t.space==='private'))dispose(tab);
 tabs=tabs.filter(t=>t.space!=='private');privateServices?.close();await privateNetwork?.close();
 await privateSession?.clearStorageData();await privateSession?.clearCache();await privateSession?.clearAuthCache();
 blocker.clearPrivate();setupPrivate();if(space==='private')await action('space',homeSpace());emit();
}
// Right-click on an extension in the toolbar popover (0.43): the extension's own action menu items (chrome.contextMenus
// with the "action" context) and Prism's Options, Open, Reload, Turn off, Manage and Remove, as in Chrome.
function extensionMenuTemplate(id){const ext=services.extensionRows().find(e=>e.id===String(id||''));if(!ext)return null;const T=text=>translate(settings.language,text),store=extensionApi?.ctx?.store,own=[],seen=new Set();
 if(ext.loaded&&typeof store?.buildMenuItems==='function')for(const type of ['action','browser_action','page_action'])try{for(const item of store.buildMenuItems(id,type)||[]){const k=item.type+'|'+item.label;if(!seen.has(k)){seen.add(k);own.push(item);}}}catch{}
 return [{label:ext.name,enabled:false},...(own.length?[{type:'separator'},...own]:[]),{type:'separator'},
  ...(ext.loaded&&ext.hasOptions?[{label:T('Options'),click:()=>action('extension',{command:'options',id:ext.id}).catch(()=>{})}]:[]),
  ...(ext.loaded&&(ext.hasPopup||ext.hasSidePanel)?[{label:T(ext.hasPopup?'Open Popup':'Open Side Panel'),click:()=>action('extension-action',{id:ext.id}).catch(()=>{})}]:[]),
  ...(ext.enabled?[{label:T('Reload'),click:()=>action('extension',{command:'reload',id:ext.id}).catch(()=>{})}]:[]),
  {label:T(ext.enabled?'Turn Off':'Turn On'),click:()=>action('extension',{command:'toggle',id:ext.id}).catch(()=>{})},{type:'separator'},
  {label:T('Manage Extensions'),click:()=>win.webContents.send('open-panel','extensions')},
  {label:T('Remove from Prism…'),click:async()=>{const answer=await dialog.showMessageBox(win,{type:'question',message:T('Remove “{name}”?').replace('{name}',ext.name),buttons:[T('Cancel'),T('Remove')],defaultId:0,cancelId:0});if(answer.response===1)action('extension',{command:'remove',id:ext.id}).catch(()=>{});}}];}
function extensionMenu(id){const template=extensionMenuTemplate(id);if(template&&win&&!win.isDestroyed())Menu.buildFromTemplate(template).popup({window:win});}
// Screen sharing (getDisplayMedia, 0.43): macOS 15+ shows its own screen and window picker; older systems get a list.
function shareScreen(ses){ses.setDisplayMediaRequestHandler(async(request,reply)=>{let answered=false;const callback=streams=>{if(answered)return;answered=true;try{reply(streams);}catch{}};try{const {desktopCapturer}=require('electron'),T=text=>translate(settings.language,text);
 const sources=(await desktopCapturer.getSources({types:['screen','window'],thumbnailSize:{width:0,height:0}})).filter(s=>s.name&&!/^Prism$/.test(s.name)).slice(0,9);
 const host=(()=>{try{return new URL(request.securityOrigin||request.frame?.url||'').host;}catch{return '';}})();
 const answer=await dialog.showMessageBox(win,{message:T('{site} wants to share your screen').replace('{site}',host||T('This site')),detail:T('Choose what to share.'),buttons:[T('Cancel'),...sources.map(s=>s.id.startsWith('screen:')?T('Entire screen')+(sources.filter(x=>x.id.startsWith('screen:')).length>1?' · '+s.name:''):s.name.slice(0,60))],defaultId:0,cancelId:0});
 const source=sources[answer.response-1];callback(source?{video:source}:{});}catch{callback({});}},{useSystemPicker:!smoke});}
// HTTP sign-in (Basic/Digest): a small sheet over the window asks for a user name and password.
function signInPrompt(authInfo,wc){return new Promise(resolve=>{const T=text=>translate(settings.language,text),dark=nativeTheme.shouldUseDarkColors,host=authInfo.host+(authInfo.port&&![80,443].includes(authInfo.port)?':'+authInfo.port:'');
 const esc=v=>String(v||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
 const sheet=new BrowserWindow({parent:win,modal:true,width:380,height:250,resizable:false,minimizable:false,maximizable:false,show:false,backgroundColor:dark?'#2c2c2e':'#f2f2f4',webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,javascript:true}});
 const html='<!doctype html><meta charset=utf-8><meta http-equiv="Content-Security-Policy" content="default-src \'none\';style-src \'unsafe-inline\';script-src \'unsafe-inline\'"><style>:root{color-scheme:light dark;font:13px -apple-system,sans-serif}body{margin:0;padding:18px 20px;background:'+(dark?'#2c2c2e':'#f2f2f4')+'}h1{font-size:13px;font-weight:600;margin:0 0 4px}p{margin:0 0 12px;color:'+(dark?'#aeaeb2':'#6e6e73')+';font-size:12px;overflow-wrap:anywhere}input{display:block;width:100%;box-sizing:border-box;height:26px;margin:0 0 8px;padding:0 8px;border-radius:6px;border:.5px solid '+(dark?'#545458':'#c7c7cc')+';background:'+(dark?'#1c1c1e':'#fff')+';color:inherit;font:inherit}div{display:flex;justify-content:flex-end;gap:8px;margin-top:12px}button{height:26px;padding:0 14px;border-radius:6px;border:0;font:inherit;background:'+(dark?'#48484a':'#e5e5ea')+';color:inherit}button[type=submit]{background:#0a84ff;color:#fff}</style>'+
  '<form><h1>'+esc(T('Sign in to {site}').replace('{site}',host))+'</h1><p>'+esc(authInfo.realm?T('The site says: “{realm}”').replace('{realm}',authInfo.realm.slice(0,120)):T('This site needs a user name and password.'))+(authInfo.scheme==='basic'&&authInfo.port!==443&&!authInfo.isProxy?' '+esc(T('Your password is sent without encryption.')):'')+'</p><input name=u autocomplete=username placeholder="'+esc(T('User name'))+'" autofocus><input name=p type=password placeholder="'+esc(T('Password'))+'"><div><button type=button>'+esc(T('Cancel'))+'</button><button type=submit>'+esc(T('Sign In'))+'</button></div></form>'+
  '<script>const f=document.forms[0];f.onsubmit=e=>{e.preventDefault();document.title=JSON.stringify({username:f.u.value,password:f.p.value});};f.querySelector("button[type=button]").onclick=()=>{document.title="cancel"};addEventListener("keydown",e=>{if(e.key==="Escape")document.title="cancel"});</script>';
 let done=false;const finish=answer=>{if(done)return;done=true;resolve(answer);if(!sheet.isDestroyed())sheet.close();};
 sheet.webContents.on('page-title-updated',(e,title)=>{if(title==='cancel')finish(null);else if(title.startsWith('{'))try{finish(JSON.parse(title));}catch{finish(null);}});
 sheet.webContents.setWindowOpenHandler(()=>({action:'deny'}));sheet.webContents.on('will-navigate',e=>e.preventDefault());sheet.on('closed',()=>finish(null));if(wc&&!wc.isDestroyed())wc.once('destroyed',()=>finish(null));
 sheet.once('ready-to-show',()=>sheet.show());sheet.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent(html));});}
// Screenshots (0.70, page-tools.cjs): the whole page or what is visible, to Downloads and the clipboard.
async function takeScreenshot(full){const t=tabs.find(x=>x.id===activeId),wc=t?.view?.webContents,T=text=>translate(settings.language,text);
 if(!wc||wc.isDestroyed()||!/^(https?|file):/i.test(t.url||''))return {error:T('Open a page to take a screenshot.')};
 try{const r=await pageTools.takeScreenshot({wc,full,dir:settings.downloadDirectory||app.getPath('downloads'),url:t.url,nativeImage,clipboard});
  feedback('screenshot',{file:r.file,message:r.fallback?'Saved what’s visible: this page can’t be captured whole':r.full?(r.cut?'Saved the first 40,000 points of the page · copied':'Full-page screenshot saved · copied'):'Screenshot saved · copied'});return {file:r.file,full:r.full};}
 catch(error){return {error:T('The page could not be captured.')};}}
// Web panels (0.70, web-panels.cjs): commands from the sidebar icons, the menus and Beam.
function webPanelAction(value){const c=value.command,id=typeof value.id==='string'?value.id:'',open=x=>{sidePanels?.close();webPanels.open(x);};
 if(c==='open'){open(id);return;}
 if(c==='toggle'){if(!webPanels.isOpen()&&!webPanels.list().length){feedback('note',{message:'Add a web panel from the sidebar’s right-click menu.'});return;}if(!webPanels.isOpen())sidePanels?.close();webPanels.toggle(id||undefined);return;}
 if(c==='close'){webPanels.close();return;}
 if(c==='add'){const t=tabs.find(x=>x.id===activeId);const entry=webPanels.add(value.preset?{preset:String(value.preset)}:{url:value.url||t?.url,name:value.name||t?.customTitle||t?.title});setupMenu();if(value.open!==false)open(entry.id);return {id:entry.id};}
 if(c==='remove'){webPanels.remove(id);setupMenu();return;}
 if(c==='keep'){webPanels.setKeep(id,!!value.keep);return;}
 if(c==='move'){webPanels.move(id,typeof value.beforeId==='string'?value.beforeId:'');return;}
 if(c==='reload'){webPanels.reload(id);return;}
 if(c==='home'){webPanels.home(id);return;}
 if(c==='tab'){webPanels.asTab(id);return;}
 if(c==='menu'){const p=webPanels.list().find(x=>x.id===id);if(!p)return;Menu.buildFromTemplate(localizedMenu([{label:p.open?'Close Panel':'Open Panel',click:()=>webPanelAction({command:'toggle',id})},{label:'Reload',enabled:p.loaded,click:()=>webPanels.reload(id)},{label:'Back to Start Page',enabled:p.loaded,click:()=>webPanels.home(id)},{label:'Open as Tab',click:()=>webPanels.asTab(id)},{type:'separator'},{label:'Keep Loaded',type:'checkbox',checked:p.keep,click:()=>webPanels.setKeep(id,!p.keep)},{type:'separator'},{label:'Remove from Sidebar',click:()=>webPanelAction({command:'remove',id})}])).popup({window:win});return;}
 if(c==='add-menu'){Menu.buildFromTemplate(localizedMenu(webPanelMenu())).popup({window:win});return;}}
function webPanelMenu(){const t=tabs.find(x=>x.id===activeId),web=/^https?:/i.test(t?.url||''),added=webPanels.list();
 return [...webPanels.presets().map(p=>({label:p.name,type:'checkbox',checked:p.added,click:()=>p.added?webPanelAction({command:'remove',id:p.id}):webPanelAction({command:'add',preset:p.id})})),
  ...added.filter(p=>!p.preset).map(p=>({label:p.name,raw:true,type:'checkbox',checked:true,click:()=>webPanelAction({command:'remove',id:p.id})})),
  {type:'separator'},{label:'Add This Page as a Panel',enabled:web&&!added.some(p=>p.url===t.url)&&added.length<12,click:()=>webPanelAction({command:'add'})}];}
// While Settings → Keyboard waits for a key, the key goes to it and not to the menu (before-input-event stops both).
// A menu key typed on a layout where its punctuation needs ⌥ (⌘[ is ⌥⌘8 on Turkish Q): the key in "["'s place types ğ,
// which macOS's menu doesn't take for ⌘[, so Prism runs the menu item itself (shortcut-keys.js layoutFallback).
function menuItemFor(accel,items=Menu.getApplicationMenu()?.items||[]){for(const i of items){if(i.accelerator&&i.enabled!==false&&shortcutKeys.normalizeAccel(i.accelerator)===accel)return i;const s=i.submenu&&menuItemFor(accel,i.submenu.items);if(s)return s;}return null;}
function layoutKey(event,input){if(input.type!=='keyDown'||!(input.meta||input.control)||!shortcutKeys.layoutFallback(input))return false;const a=shortcutKeys.fromEvent(input,isMac),item=a&&menuItemFor(a);if(!item)return false;
 event.preventDefault();try{item.click(undefined,BrowserWindow.getFocusedWindow()||win,BrowserWindow.getFocusedWindow()?.webContents);}catch(e){console.error('[Prism] layout key',e);}return true;}
// F6 moves the keyboard between the page and Prism's own controls (as in Chrome and Firefox): from the page to the chosen
// tab in the sidebar (⇧F6: the address field), and from the sidebar back into the page. Without it a keyboard or
// VoiceOver user could leave a page only with ⌘L.
const f6=input=>input.type==='keyDown'&&input.key==='F6'&&!input.meta&&!input.control&&!input.alt&&!input.isAutoRepeat;
function focusChrome(address){if(!win||win.isDestroyed())return;win.focus();win.webContents.focus();
 win.webContents.executeJavaScript(`window.prismFocusChrome?.(${address?"'address'":"'tab'"})`).then(done=>{if(!done)command('l');}).catch(()=>command('l'));}
function recordShortcuts(wc){wc.on('before-input-event',(event,input)=>{if(!shortcutRecording&&layoutKey(event,input))return;if(!shortcutRecording||input.type!=='keyDown'||/^(Meta|Control|Alt|Shift|CapsLock|Fn)$/.test(input.key))return;event.preventDefault();
 const key={accelerator:shortcutKeys.fromEvent(input,isMac),key:input.key,plain:!input.meta&&!input.control&&!input.alt};wc.executeJavaScript('window.prismShortcutKey&&window.prismShortcutKey('+JSON.stringify(key)+')').catch(()=>{});});}
// Lens from any app (0.71, like Little Arc): a system-wide key (⌃⌥⌘N unless changed in Settings → Keyboard) opens a
// Lens window over whatever app is in front, with its address field ready; pressed again in that Lens it closes it.
// Lens windows open in the space on screen (never Private, never a locked space).
let lensAnywhereKey=null;
function registerLensAnywhere(accelerator){const {globalShortcut}=require('electron');if(lensAnywhereKey===(accelerator||null))return;
 if(lensAnywhereKey){try{globalShortcut.unregister(lensAnywhereKey);}catch{}lensAnywhereKey=null;}
 if(!accelerator||smoke&&process.env.PRISM_TEST_GLOBAL_KEYS!=='1')return;
 try{if(globalShortcut.register(accelerator,()=>lensAnywhere()))lensAnywhereKey=accelerator;else console.warn('lens-anywhere: key taken by another app',accelerator);}catch(error){console.warn('lens-anywhere',error?.message||error);}}
function lensAnywhere(){if(!peek)return null;const focused=peek.windows().find(l=>!l.win.isDestroyed()&&l.win.isFocused());if(focused){peek.closeView(focused.view);return null;}
 const target=space==='private'||spaceLocked(space)?firstOpenSpace():space;if(target==='private')return null;return peek.openWindow('',target);}
app.on('will-quit',()=>{try{require('electron').globalShortcut.unregisterAll();}catch{}});
function setupMenu() {
  // 0.70: every rebindable command takes the person's key (Settings → General → Keyboard, shortcut-keys.js).
  const keys=shortcutKeys.current(settings.shortcuts),K=id=>keys[id]?{id,accelerator:keys[id]}:{id},
   // A command's menu item takes its name from the shortcut list, so the menu bar and Settings → Keyboard always agree.
   C=id=>({label:shortcutKeys.COMMANDS.find(c=>c.id===id).label,...K(id)});registerLensAnywhere(keys['lens-anywhere']);
  // An item with a name is translated from the catalog; one that only has a macOS role (Cut, Minimize…) takes its name from menu-roles.cjs.
  require('./catchup-locales.js');const roleName=require('./menu-roles.cjs').name;
  const localize=items=>items.map(item=>({...item,...(item.id&&item.click?{click:(...args)=>{usedCommand(item.id);return item.click(...args);}}:{}),...(item.label?{label:translate(settings.language,item.label)}:roleName(item.role,settings.language)),...(item.submenu?{submenu:localize(item.submenu)}:{})}));
  Menu.setApplicationMenu(Menu.buildFromTemplate(localize([
    {label:'Prism',submenu:[{role:'about'},{label:'Check for Updates…',click:()=>{win.webContents.send('open-panel','updates');updater.check();}},{label:translate(settings.language,'What’s New'),click:()=>showWhatsNew()},{label:'Release Notes',click:()=>action('release-notes')},{...C('settings'),click:()=>togglePanel('appearance',settingsPane)},{type:'separator'},{role:'hide'},{role:'hideOthers'},{role:'unhide'},{type:'separator'},{role:'quit'}]},
    {label:'File',submenu:[{...C('new-tab'),click:()=>command('k')},...(Object.values(keys).includes('CmdOrCtrl+N')?[]:[{label:'New Tab',accelerator:'CmdOrCtrl+N',visible:false,acceleratorWorksWhenHidden:true,click:()=>command('k')}]),{...C('private-tab'),click:()=>privateTab()},{...C('open-file'),click:()=>action('open-file').then(r=>{const m=r?.error||r?.message;if(m)feedback('note',{message:m});})},{...C('lens-window'),click:()=>action('lens-window')},{...C('lens-anywhere'),click:()=>lensAnywhere()},{...C('board'),click:()=>toggleBoard()},{type:'separator'},{...C('close-tab'),click:()=>{if(moodboard?.owns(BrowserWindow.getFocusedWindow()))moodboard.window().close();else command('w');}},{label:'Close Window',id:'close-window',accelerator:'CmdOrCtrl+Shift+W',click:()=>action('close-window')},{...C('reopen-tab'),click:()=>command('reopen')},{...C('tidy'),click:()=>action('tidy').then(r=>{if(r?.message)feedback('note',{message:r.message});})},{...C('keep-awake'),click:()=>action('protect')},{type:'separator'},{...C('save-page'),click:()=>action('save-page')},{...C('screenshot-full'),click:()=>action('screenshot',{full:true})},{...C('screenshot-visible'),click:()=>action('screenshot',{full:false})},{...C('page-note'),click:()=>togglePageNote()},{type:'separator'},{...C('save-media'),click:()=>downloadMedia()},{...C('save-image'),click:()=>pickImage()},{...C('print'),click:()=>action('print')},{type:'separator'},{label:'Import From',submenu:[{label:'Another Browser…',click:()=>action('open-tool',{section:'imports'})},{type:'separator'},{label:'Bookmarks File…',click:()=>action('import-bookmark-file').then(r=>{if(r?.error||r?.message)feedback('note',{message:r.error||r.message});},e=>feedback('note',{message:e.message}))},{label:'Google Sign-In…',click:()=>offerGoogleSignin(tabs.find(x=>x.id===activeId),true)},{label:'Apple Sign-In from Safari…',visible:isMac,click:()=>offerAppleSignin(tabs.find(x=>x.id===activeId),true)},{label:'Passwords File…',click:()=>action('import-passwords').then(r=>{if(r?.error||r?.message)feedback('note',{message:r.error||r.message});},e=>feedback('note',{message:e.message}))}]},{label:'Add to Dock…',visible:isMac,click:()=>action('add-to-dock').then(r=>{if(r?.error)feedback('note',{message:r.error});})}]},
    {label:'Edit',submenu:[{...C('copy-link'),click:()=>action('copy-page-url')},{label:'Undo',accelerator:'CmdOrCtrl+Z',click:()=>undoKey()},{label:'Restore Closed Tab',accelerator:'Control+Z',visible:false,acceleratorWorksWhenHidden:true,click:()=>undoKey()},{role:'redo'},{type:'separator'},{role:'cut'},{role:'copy'},{role:'paste'},{role:'pasteAndMatchStyle'},{role:'delete'},{role:'selectAll'}]},
    {label:'Bookmarks',submenu:[{...C('bookmark'),click:()=>action('bookmark-current')},{label:'Add to Reading List',accelerator:'CmdOrCtrl+Shift+D',click:()=>action('reading-add')},{label:'Show Reading List',click:()=>feedback('reading-show')},{...C('bookmarks'),click:()=>togglePanel('bookmarks',s=>s==='bookmarks')},{label:'Export Bookmarks…',click:()=>action('bookmarks-export').then(r=>{const m=r?.error||r?.message;if(m)feedback('note',{message:m});})},{type:'separator'},{label:'Import from Another Browser…',click:()=>action('open-tool',{section:'imports'})}]},
    // View, grouped as in Safari: getting around the page, reloading, ways to read it, Prism's own modes, design tools,
    // the inspector and zoom. Shortcuts into Settings panes sit together at the end instead of between the commands.
    {label:'View',submenu:[{...C('beam'),click:()=>toggleBeam()},{...C('address'),click:()=>command('l')},{...C('find'),click:()=>command('f')},{type:'separator'},
     {...C('reload'),click:()=>command('r')},{...C('hard-reload'),click:()=>command('R')},{type:'separator'},
     {...C('reader'),click:()=>action('reader-toggle').then(r=>{if(r?.error)feedback('note',{message:r.error});})},{label:'Translate Page',accelerator:'CmdOrCtrl+Alt+T',click:()=>action('translate-toggle')},{label:'Translate Selected Text',click:()=>action('page-ai-open-selection')},{...C('clear-view'),click:()=>action('set-setting',{key:'compactMode',value:!settings.compactMode})},{...C('web-panel'),click:()=>action('web-panel',{command:'toggle'})},{label:'Picture in Picture',click:()=>action('pip')},{type:'separator'},
     {...C('focus'),click:()=>action('focus-toggle')},{...C('tempo'),click:()=>action('tempo')},{label:'Instagram Mobile App',click:()=>action('instagram-app-open')},...(designTools?[designTools.appMenu()]:[]),{type:'separator'},
     {...C('view-source'),click:()=>action('view-source').then(r=>{const m=r?.error||r?.message;if(m)feedback('note',{message:m});})},{...C('inspect'),click:()=>toggleInspector()},{type:'separator'},
     {label:'Zoom In',accelerator:'CmdOrCtrl+Plus',click:()=>zoomActive(1)},{label:'Zoom In',accelerator:'CmdOrCtrl+=',visible:false,acceleratorWorksWhenHidden:true,click:()=>zoomActive(1)},{label:'Zoom Out',accelerator:'CmdOrCtrl+-',click:()=>zoomActive(-1)},{label:'Actual Size',accelerator:'CmdOrCtrl+0',click:()=>zoomActive(0)},{role:'togglefullscreen'},{type:'separator'},
     {label:'Open in Settings',submenu:[{label:'Profile',click:()=>win.webContents.send('open-panel','profile')},{label:'Tabs & Layout',click:()=>win.webContents.send('open-panel','workspace')},{label:'Site Permissions',click:()=>win.webContents.send('open-panel','permissions')},{label:'AI & Assistants',click:()=>win.webContents.send('open-panel','ai')},{label:'Page Assistant',click:()=>win.webContents.send('open-panel','page-assistant')}]}]},
    // Spaces: ⌃1…⌃9 go to the first nine (as in the spaces popover), named after them.
    {label:'Spaces',submenu:[{label:'Show All Spaces',click:()=>win?.webContents.send('open-panel','quick-spaces')},{type:'separator'},...settings.spaces.slice(0,9).map((s,i)=>({label:s.name,accelerator:'Control+'+(i+1),click:()=>action('space',s.id).catch(()=>{})})),{label:'Private',click:()=>action('space','private').catch(()=>{})}]},
    // History, Window and Help as in Safari (0.40): ⌘[ and ⌘] go back and forward, the Window menu is macOS's own
    // (Minimize, Zoom, Bring All to Front and the window list) and Help has macOS's menu search.
    {label:'History',submenu:[{...C('back'),click:()=>action('back')},{...C('forward'),click:()=>action('forward')},{type:'separator'},{label:'Reopen Closed Tab',click:()=>command('reopen')},{...C('history'),click:()=>togglePanel('history',s=>s==='history')},{...C('clear-data'),click:()=>openClearData()}]},
    {label:'Downloads',submenu:[{...C('downloads'),click:()=>togglePanel('downloads',s=>s==='downloads'||s==='quick-downloads')}]},
    // Window as in Safari: macOS's own items and window list, plus the tab keys (⌘1–⌘9 and ⇧⌘] ⇧⌘[ work but stay out of sight).
    {label:'Window',role:'windowMenu',submenu:[{role:'minimize'},{role:'zoom'},{type:'separator'},{...C('next-tab'),click:(_item,_win,event)=>switchTab(1,event)},{...C('previous-tab'),click:(_item,_win,event)=>switchTab(-1,event)},
     {label:'Next Tab',accelerator:'CmdOrCtrl+Shift+]',visible:false,acceleratorWorksWhenHidden:true,click:()=>stepTab(1)},{label:'Previous Tab',accelerator:'CmdOrCtrl+Shift+[',visible:false,acceleratorWorksWhenHidden:true,click:()=>stepTab(-1)},
     ...Array.from({length:9},(_,i)=>({label:'Tab '+(i+1),accelerator:'CmdOrCtrl+'+(i+1),visible:false,acceleratorWorksWhenHidden:true,click:()=>pickTab(i+1)})),
     ...(isMac?[{type:'separator'},{role:'front'}]:[])]},
    {label:'Help',role:'help',submenu:[{label:'Release Notes',click:()=>action('release-notes')},{label:'Moving from Arc…',click:()=>action('moving-from-arc')},{label:'What’s New',click:()=>showWhatsNew()},{type:'separator'},{label:'Discover Prism',click:()=>action('discover')},{label:'Show Me Around',click:()=>action('tour')},{type:'separator'},{label:'Report a Problem…',click:()=>betaReport.reportProblem(win)}]}
  ])));
  // With the window closed, a menu command brings it back first (essentials.cjs).
  essentials.menuReady(Menu.getApplicationMenu());
}
app.on('login',(event,wc,details,authInfo,callback)=>{event.preventDefault();if(wc?._prismWatch){callback();return;}signInPrompt(authInfo,wc).then(answer=>answer?callback(answer.username,answer.password):callback(),()=>callback());});
// The first launch (welcome-flow.cjs): a small setup window, and on the Mac the stage that plays before it.
let welcomeFlow=null;
app.whenReady().then(async()=>{bootMark('ready');
  if(!settings.onboardingComplete&&rawSettings.language===undefined)try{settings.language=require('./welcome-flow.cjs').pickLanguage(smoke?(process.env.PRISM_TEST_LANGUAGES||'en').split(','):app.getPreferredSystemLanguages(),['en','tr','es','pt','fr','uk']);}catch{}
  try{welcomeFlow=require('./welcome-flow.cjs').createWelcome({BrowserWindow,screen,nativeTheme,ipcMain,app,settings:()=>settings,accent:()=>accent(),dark:()=>settings.theme==='dark'||settings.theme!=='light'&&nativeTheme.shouldUseDarkColors,usual:()=>windowFrame(),first:()=>!settings.onboardingComplete,landed:()=>{feedback('welcome-landed');emit();}});welcomeFlow.start();}catch(error){console.error('Welcome: '+error.message);welcomeFlow=null;}
  const widevine=require('./widevine.cjs');widevine.start();for(const file of [vaultFile,walletFile,addressFile,passkeyFile])secureFile(file).load().catch(error=>console.error('Prism could not unlock '+path.basename(file)+': '+error.message));
  app.setAboutPanelOptions({applicationName:'Prism',applicationVersion:require('./beta-report.cjs').displayVersion(require('../package.json')),version:'Build '+require('../package.json').version,iconPath:path.join(__dirname,'..','assets','prism-current-mark.png')});
  if(!smoke){localUpdater=require('./local-updater.cjs').createLocalUpdater({app,config:require('./local-update-config.json'),onChange:()=>{if(win)emit();}});if(settings.automaticUpdates&&await localUpdater.startup()){app.exit(0);return;}}
  if(!smoke){try{library={...library,...JSON.parse(fs.readFileSync(libraryFile,'utf8'))};}catch{}}library.archive=normalizeArchive(library.archive);library.readingList=require('./reading-list.cjs').normalizeReadingList(library.readingList);library.folderIcons=require('./folders.cjs').normalizeFolderIcons(library.folderIcons);
  if(!fs.existsSync(settingsFile)&&!smoke)settings.theme=library.theme||'system';
  nativeTheme.themeSource=settings.theme;
  // Folders of profiles deleted last time (profiles.cjs), now that nothing can be using them.
  if(!smoke)try{const dir=path.join(app.getPath('userData'),'Partitions');for(const n of profilesLib.staleFolders(fs.readdirSync(dir),settings.profiles||[]))fs.rmSync(path.join(dir,n),{recursive:true,force:true});}catch{}
  const ses=session.fromPartition(browserPartition);
  const permissionFile=path.join(app.getPath('userData'),'site-permissions.json');let savedPermissions=[];if(!smoke)try{savedPermissions=JSON.parse(fs.readFileSync(permissionFile,'utf8'));}catch{}
  const externalFile=path.join(app.getPath('userData'),'external-links.json');let savedExternal=[];if(!smoke)try{savedExternal=JSON.parse(fs.readFileSync(externalFile,'utf8'));}catch{}
  externalLinks=require('./external-links.cjs').createExternalLinks({load:savedExternal,save:rows=>{if(!smoke){fs.mkdirSync(path.dirname(externalFile),{recursive:true});fs.writeFileSync(externalFile+'.tmp',JSON.stringify(rows),{mode:0o600});fs.renameSync(externalFile+'.tmp',externalFile);}},appName:url=>{try{return (app.getApplicationNameForProtocol(url)||'').replace(/\.app$/i,'');}catch{return '';}},prompt:p=>externalLinkHooks.prompt(p),open:url=>externalLinkHooks.open(url)});
  // macOS camera and microphone access (0.58): asked the first time a site is allowed; when Prism is turned off in
  // Privacy & Security, say so once per launch and offer the right System Settings pane instead of failing silently.
  const mediaDenied=new Set();
  async function macMediaAccess(keys){if(smoke||process.platform!=='darwin')return true;let ok=true;
   for(const key of keys.filter(k=>k==='camera'||k==='microphone')){let status='granted';try{status=systemPreferences.getMediaAccessStatus(key);}catch{}
    if(status==='not-determined'){try{status=await systemPreferences.askForMediaAccess(key)?'granted':'denied';}catch{status='granted';}if(status==='denied'){mediaDenied.add(key);ok=false;continue;}}
    if(status==='denied'||status==='restricted'){ok=false;if(mediaDenied.has(key))continue;mediaDenied.add(key);const T=text=>translate(settings.language,text);
     dialog.showMessageBox(win,{type:'warning',message:T(key==='camera'?'Prism can’t use your camera':'Prism can’t use your microphone'),detail:T(key==='camera'?'Turn on Prism in System Settings → Privacy & Security → Camera, then reload the page.':'Turn on Prism in System Settings → Privacy & Security → Microphone, then reload the page.'),buttons:[T('Open System Settings'),T('Not now')],defaultId:0,cancelId:1})
      .then(r=>{if(r.response===0)shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_'+(key==='camera'?'Camera':'Microphone')).catch(()=>{});}).catch(()=>{});}}
   return ok;}
  permissions=createPermissions({systemAccess:macMediaAccess,load:savedPermissions,tabFor:wc=>tabs.find(t=>t.id===activeId&&t.view?.webContents===wc),tabOf:wc=>tabs.find(t=>t.view?.webContents===wc),save:rows=>{if(!smoke){fs.mkdirSync(path.dirname(permissionFile),{recursive:true});fs.writeFileSync(permissionFile+'.tmp',JSON.stringify(rows),{mode:0o600});fs.renameSync(permissionFile+'.tmp',permissionFile);}},prompt:async(site,keys)=>{if(smoke)return 'ask';const T=text=>translate(settings.language,text),names={camera:'your camera',microphone:'your microphone',geolocation:'your location',notifications:'show notifications',clipboard:'your clipboard',midi:'your MIDI devices'};
   const answer=await dialog.showMessageBox(win,{message:T('{site} wants to use {what}').replace('{site}',new URL(site).host).replace('{what}',keys.map(k=>T(names[k]||k)).join(T(' and '))),detail:T('Your choice applies to this site in Personal and Work. macOS may require additional permission.'),buttons:[T('Not now'),T('Block'),T('Allow')],defaultId:2,cancelId:0});return ['ask','block','allow'][answer.response];}});
  // Device access (devices.cjs, 0.43): WebHID, WebUSB, Web Serial and Web Bluetooth with a native chooser.
  const deviceFile=path.join(app.getPath('userData'),'site-devices.json');let savedDevices=[];if(!smoke)try{savedDevices=JSON.parse(fs.readFileSync(deviceFile,'utf8'));}catch{}
  devices=require('./devices.cjs').createDevices({load:savedDevices,enabled:()=>settings.deviceAccess!==false,isPrivate:wc=>tabs.some(t=>t.space==='private'&&t.view?.webContents===wc),translate:text=>translate(settings.language,text),
   save:rows=>{if(!smoke){fs.mkdirSync(path.dirname(deviceFile),{recursive:true});fs.writeFileSync(deviceFile+'.tmp',JSON.stringify(rows),{mode:0o600});fs.renameSync(deviceFile+'.tmp',deviceFile);}},
   choose:async({host,type,names})=>{const T=text=>translate(settings.language,text),kind={hid:'a keyboard, mouse or other input device',usb:'a USB device',serial:'a serial port',bluetooth:'a Bluetooth device'}[type];
    if(deviceChooser)return deviceChooser({host,type,names});
    if(!names.length){await dialog.showMessageBox(win,{type:'info',message:T('{site} wants to connect to {what}').replace('{site}',host).replace('{what}',T(kind)),detail:T('No compatible devices found. Plug the device in (or turn it on) and try again.'+(type==='bluetooth'?' Prism needs Bluetooth access in System Settings → Privacy & Security.':'')),buttons:[T('OK')]});return null;}
    const answer=await dialog.showMessageBox(win,{message:T('{site} wants to connect to {what}').replace('{site}',host).replace('{what}',T(kind)),detail:T('Choose a device. The site can use it until you remove it in its site settings.'),buttons:[T('Cancel'),...names.slice(0,8)],defaultId:0,cancelId:0});return answer.response>0?answer.response-1:null;}});
  const hiddenFile=path.join(app.getPath('userData'),'site-hidden.json');let hiddenMemory={};
  siteControls=require('./site-controls.cjs').createSiteControls({permissions,devices,privateKeep,activeTab:()=>tabs.find(t=>t.id===activeId),settings,saveSettings,systemDark:()=>nativeTheme.shouldUseDarkColors,pages:()=>tabs.filter(t=>t.view&&t.space!=='private'&&!t.view.webContents.isDestroyed()).map(t=>t.view.webContents),translate:text=>translate(settings.language,text),defaultZoom:()=>settings.pageZoom||1,
   readHidden:()=>{if(smoke)return hiddenMemory;try{return JSON.parse(fs.readFileSync(hiddenFile,'utf8'));}catch{return {};}},
   writeHidden:value=>{hiddenMemory=value;if(!smoke){fs.mkdirSync(path.dirname(hiddenFile),{recursive:true});fs.writeFileSync(hiddenFile+'.tmp',JSON.stringify(value),{mode:0o600});fs.renameSync(hiddenFile+'.tmp',hiddenFile);}},
   confirm:async message=>smoke||(await dialog.showMessageBox(win,{type:'question',message,buttons:[translate(settings.language,'Cancel'),translate(settings.language,'Clear')],defaultId:0,cancelId:0})).response===1});
  ses.setPermissionRequestHandler((wc,p,cb,d)=>{if(p==='fullscreen'){cb(allowFullscreen(wc));return;}if(openWithoutPrompt.has(p)){cb(true);return;}if(p==='openExternal'){cb(false);if(d?.externalURL)openExternalLink(wc,d.externalURL,false);return;}permissions.request(wc,p,cb,d).catch(()=>{});});
  passkeyPicker=require('./passkey-selection.cjs').passkeyHandler({activeTab:()=>tabs.find(t=>t.id===activeId),choose:async(origin,accounts)=>{if(accounts.length===1)return accounts[0].credentialId;const choice=await dialog.showMessageBox(win,{message:'Choose a passkey',detail:origin,buttons:['Cancel',...accounts.map(a=>String(a.name||a.displayName||'Saved account').slice(0,200))],defaultId:0,cancelId:0});return accounts[choice.response-1]?.credentialId;}});ses.on('select-webauthn-account',passkeyPicker);
  ses.setPermissionCheckHandler((wc,p,url,d)=>p==='fullscreen'?allowFullscreen(wc):openWithoutPrompt.has(p)||devices.check(wc,p,url)||permissions.check(wc,p,url,d));devices.attach(ses);shareScreen(ses);
  // Registered before electron-chrome-extensions, which freezes `chrome` once its own APIs are in place.
  for(const type of ['frame','service-worker'])ses.registerPreloadScript({id:'prism-extension-compat-'+type,type,filePath:path.join(__dirname,'extension-compat-preload.cjs')});
  // Pages an extension lists in externally_connectable can message it (0.57; Claude's sign-in ends on claude.ai).
  ses.registerPreloadScript({id:'prism-external-messaging',type:'frame',filePath:path.join(__dirname,'external-messaging-preload.cjs')});
  registerGestures(ses);
  // chrome.permissions matched the way Chrome matches host patterns; optional permissions ask once (0.44).
  extensionPermissions=require('./extension-permissions.cjs').createExtensionPermissions({file:path.join(app.getPath('userData'),'extension-permissions.json'),
   ask:async({name,permissions,origins})=>{const list=[...permissions,...origins.map(o=>o.replace(/^\*:\/\//,'').replace(/\/\*$/,''))].slice(0,12).join('\n');
    const answer=await dialog.showMessageBox(win,{type:'question',message:menuLabel('Allow {name} more access?').replace('{name}',String(name||'').slice(0,80)),detail:list,buttons:[menuLabel('Don’t Allow'),menuLabel('Allow')],defaultId:1,cancelId:0});return answer.response===1;}});
  extensionApi=new ElectronChromeExtensions({license:'GPL-3.0',session:ses,
    createTab:async details=>{if(details.url&&!allowedTabURL(details.url))throw Error('Unsupported tab URL.');const t=makeTab(details.url||'https://www.google.com/',details.active!==false,space==='private'?homeSpace():space);attach(t);return [t.view.webContents,win];},
    selectTab:wc=>{const t=tabs.find(t=>t.view?.webContents===wc);if(t&&t!==warming)selectTab(t.id);},
    removeTab:wc=>{const t=tabs.find(t=>t.view?.webContents===wc);if(t)return closeTab(t.id);},
    // Tab details as Chrome reports them: group (0.57, extension-apis.cjs), pinned, and the tab's place in its space.
    assignTabDetails:(details,wc)=>{const t=tabs.find(t=>t.view?.webContents===wc);if(!t)return;details.pinned=!!t.pinned;details.groupId=extensionApis?.groupIdOf(wc)??-1;details.index=tabs.filter(x=>(x.space||'personal')===(t.space||'personal')).indexOf(t);},
    requestPermissions:async(extension,request)=>extensionPermissions?.request(extension,request)??false,
    // chrome.windows.create: extension pages (pop-out vaults, translators, sign-in helpers) get their own sized window
    // registered with the extension API; plain web pages open as Prism tabs instead.
    createWindow:async details=>{const urls=(Array.isArray(details.url)?details.url:[details.url]).filter(u=>typeof u==='string'&&u);const ext=urls.filter(u=>u.startsWith('chrome-extension://')&&allowedTabURL(u));
     if(!ext.length){for(const u of urls)if(/^https?:\/\//i.test(u))makeTab(u,details.focused!==false,space==='private'?homeSpace():space);return win;}
     const [cw,ch]=win.getContentSize(),[wx,wy]=win.getPosition(),width=Math.max(320,Math.min(Number(details.width)||460,1600)),height=Math.max(240,Math.min(Number(details.height)||640,1200));
     const child=new BrowserWindow({width,height,x:Number.isFinite(details.left)?details.left:Math.round(wx+(cw-width)/2),y:Number.isFinite(details.top)?details.top:Math.round(wy+Math.max(40,(ch-height)/3)),show:false,title:'Prism',autoHideMenuBar:true,minimizable:details.type!=='popup',fullscreenable:details.type==='normal',backgroundColor:nativeTheme.shouldUseDarkColors?'#1c1f24':'#ffffff',webPreferences:{session:ses,sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true,allowRunningInsecureContent:false}});
     extensionWindows.add(child);child.once('closed',()=>extensionWindows.delete(child));guardPopup(child,{space:space==='private'?homeSpace():space});extensionApi.addTab(child.webContents,child);
     child.webContents.on('page-title-updated',(_e,title)=>child.setTitle(String(title||'Prism').slice(0,200)));
     // Shown (and focused) before loading so chrome.windows.getCurrent() in the page reports this window, not Prism's.
     if(details.state==='maximized')child.maximize();if(details.focused===false)child.showInactive();else{child.show();child.focus();}await child.loadURL(ext[0]).catch(()=>{});return child;},
    removeWindow:window=>{if(extensionWindows.has(window)&&!window.isDestroyed())window.destroy();}
  });
  // electron-chrome-extensions 4.9 passes chrome.windows.create URLs to createWindow unresolved, so "vault.html" would lose
  // its extension. Resolve them against the calling extension first; if the internals change, creation simply falls back.
  {const store=extensionApi.ctx?.store;if(store&&typeof store.createWindow==='function'){const original=store.createWindow.bind(store);
   store.createWindow=(event,details)=>{const base=event?.extension?.url,fix=u=>typeof u==='string'&&base&&!/^[a-z][a-z0-9+.-]*:/i.test(u)?new URL(u,base).href:u;return original(event,details?{...details,url:Array.isArray(details.url)?details.url.map(fix):fix(details.url)}:details);};}}
  extensionPermissions.attach(extensionApi.ctx.router,id=>ses.extensions.getExtension(id));
  // Native messaging that handles large and non-ASCII messages (0.47), e.g. Apple's iCloud Passwords helper.
  try{require('./native-messaging.cjs').attach(extensionApi.ctx.router,{userData:app.getPath('userData')});}catch(error){console.error('native messaging',error);}
  // The rest of the Chrome APIs Claude in Chrome needs (0.57): debugger, tab groups, screenshots, offscreen documents,
  // web auth flows, header rules, downloads, contexts, and messages from claude.ai.
  {const G=require('./tab-groups.cjs'),tabOf=wc=>tabs.find(t=>t.view?.webContents===wc&&t.space!=='private'),commit=()=>{persist();emit();};
   const groups={keyOf:wc=>tabOf(wc)?.group||'',exists:key=>!!key&&tabs.some(t=>t.group===key),list:()=>[...new Set(tabs.filter(t=>t.group&&t.space!=='private').map(t=>t.group))],
    info:key=>{const t=tabs.find(t=>t.group===key);return {title:t?.groupName||'',color:t?.groupColor||'grey',collapsed:false,windowId:win&&!win.isDestroyed()?win.id:-1};},
    group:(wcs,key)=>{const list=wcs.map(tabOf).filter(Boolean);if(!list.length)return null;let k=key,rest=list;
     if(!k){const first=list[0];if(first.group){const next=G.leave(tabs,first.id);if(next)tabs.splice(0,tabs.length,...next);}if(!G.create(tabs,first.id))return null;k=first.group;rest=list.slice(1);}
     for(const t of rest){if(t.group===k)continue;const anchor=[...tabs].reverse().find(x=>x.group===k&&x!==t);if(!anchor)continue;const next=G.join(tabs,t.id,anchor.id);if(next)tabs.splice(0,tabs.length,...next);}
     commit();return tabs.some(t=>t.group===k)?k:null;},
    ungroup:wcs=>{for(const t of wcs.map(tabOf).filter(Boolean)){const next=G.leave(tabs,t.id);if(next)tabs.splice(0,tabs.length,...next);}commit();},
    update:(key,{title,color})=>{const members=tabs.filter(t=>t.group===key);if(title)G.rename(members,key,title);if(color)for(const t of members)t.groupColor=color;commit();}};
   guardCookies(ses,false);
   extensionApis=require('./extension-apis.cjs').createExtensionApis({ses,router:extensionApi.ctx.router,store:extensionApi.ctx.store,groups,
    tabsApi:{updated:wc=>{try{extensionApi.api?.tabs?.onUpdated(wc.id);}catch{}},details:wc=>{try{return extensionApi.api?.tabs?.getTabDetails(wc);}catch{return {id:wc.id};}}},
    headerHook:ownHeaders,sidePanelContexts:()=>sidePanels?.contexts?.()||[],downloadsDir:()=>settings.downloadDirectory||app.getPath('downloads'),log:error=>console.error('extension apis',error),onDebugger:debuggerChanged,allowed:(ext,url)=>{try{return !!extensionPermissions?.contains(ext,{origins:[new URL(url).origin+'/*']});}catch{return false;}}});}
  {const browserAction=extensionApi.api?.browserAction;if(browserAction&&typeof browserAction.activateClick==='function'){const original=browserAction.activateClick.bind(browserAction);
   browserAction.activateClick=details=>{const ext=services.extensionRows().find(e=>e.id===details?.extensionId&&e.loaded);if(ext?.hasPopup){action('extension-action',{id:ext.id}).catch(()=>{});return;}return original(details);};}}
  // Extension right-click items outlive a restart (0.44), as in Chrome. Most extensions create them once, in
  // chrome.runtime.onInstalled, which does not run again when Prism starts, so items such as "Save to Cosmos" used to
  // vanish after the first restart. They are kept per extension version; an update starts fresh, as in Chrome.
  {const menusApi=extensionApi.api?.contextMenus;if(menusApi?.menus instanceof Map&&typeof menusApi.addContextItem==='function'){
   const file=path.join(app.getPath('userData'),'extension-menus.json');let saved={},written='';try{saved=JSON.parse(fs.readFileSync(file,'utf8'))||{};written=JSON.stringify(saved);}catch{}
   const save=()=>{for(const ext of ses.extensions.getAllExtensions()){const items=menusApi.menus.get(ext.id);if(items?.size)saved[ext.id]={version:ext.version,items:[...items.values()].slice(0,200).map(p=>JSON.parse(JSON.stringify(p)))};else delete saved[ext.id];}
    const text=JSON.stringify(saved);if(text!==written){written=text;try{fs.writeFileSync(file,text);}catch{}}};
   let timer=null;const later=()=>{clearTimeout(timer);timer=setTimeout(save,1000);timer.unref?.();};
   const add=menusApi.addContextItem.bind(menusApi);menusApi.addContextItem=(id,props)=>{add(id,props);later();};
   // An extension reloaded by Prism (activeTab access, updates, Reload) loses its items when it unloads; they are kept here first.
   const versions=new Map(),drop=menusApi.menus.delete.bind(menusApi.menus);menusApi.menus.delete=id=>{const items=menusApi.menus.get(id);if(items?.size&&versions.has(id))saved[id]={version:versions.get(id),items:[...items.values()].slice(0,200).map(p=>JSON.parse(JSON.stringify(p)))};return drop(id);};
   ses.extensions.on('extension-loaded',(_event,ext)=>{versions.set(ext.id,ext.version);const keep=saved[ext.id];if(!keep)return;if(keep.version!==ext.version){delete saved[ext.id];later();return;}if(menusApi.menus.has(ext.id))return;for(const props of keep.items||[])if(props&&props.id!=null)add(ext.id,props);});
   // Removing items happens inside the library; changes are picked up every few seconds and when Prism quits.
   setInterval(save,5000).unref?.();app.on('before-quit',save);}}
  sidePanels=require('./side-panel.cjs').createSidePanels({slides,color:blankPage,ses,onInput:input=>extensionShortcut(input),window:()=>win,settings,saveSettings,emit,layout,router:extensionApi.ctx.router,activeTabId:()=>{const t=tabs.find(t=>t.id===activeId);return t&&t.space!=='private'&&t.view?t.view.webContents.id:-1;}});
  sidePanels.setOpenTab(url=>makeTab(url,true,space==='private'?homeSpace():space));
  webPanels=require('./web-panels.cjs').createWebPanels({slides,color:blankPage,ses,window:()=>win,settings,saveSettings,emit,layout,onInput:input=>extensionShortcut(input),openTab:url=>makeTab(url,true,space==='private'?homeSpace():space)});app.once('will-quit',()=>pageNotesStore?.flush());
  ElectronChromeExtensions.handleCRXProtocol(session.defaultSession);
  services=createServices({app,ses,window:()=>win,settings,saveSettings,emit,smoke,onDownloadComplete:id=>ai?.enqueue(id),onExtensionRemoved:id=>extensionPermissions?.forget(id)});ses.on('will-download',(_e,_item,wc)=>{try{if(wc)downloadStarted(wc);}catch{}});
  services.setSongRetry?.(d=>saveAgain(d,ses));
  webPrivacy=require('./web-privacy.cjs').createWebPrivacy({settings:()=>settings});
  blocker=new Blocker({file:path.join(app.getPath('userData'),'blocking.json'),changed:emit});blocker.upgrade=details=>webPrivacy.upgrade(details);privacyReport=require('./privacy-report.cjs').createPrivacyReport({file:path.join(app.getPath('userData'),'privacy-report.json'),allowed:()=>!settings.privacyEverywhere});blocker.report=privacyReport;app.on('will-quit',()=>privacyReport.flush());
  extras=require('./extras.cjs').createExtras({userData:app.getPath('userData'),dialog,settings,saveSettings,emit,feedback,offerUndo,spectrum,within,selectTab,T:text=>translate(settings.language,text),window:()=>win,blocker:()=>blocker,moodboard:()=>moodboard,boardSaved,
   downloads:()=>settings.downloadDirectory||app.getPath('downloads'),tab:id=>tabs.find(x=>x.id===id&&inSpace(x,space)),saving:()=>power.saving,locked:id=>!validSpace(settings.spaces,id)||spaceLocked(id),sessionFor:id=>validSpace(settings.spaces,id)?spaceSession(id):null,
   front:()=>{const t=tabs.find(x=>x.id===activeId);return t&&win?.isFocused()?{host:hostOf(t.url),space:t.space}:null;},
   openIn:async(url,to)=>{if(!win||win.isDestroyed())return;win.show();win.focus();if(space!==to)await action('space',to);const open=tabs.find(x=>x.url===url&&inSpace(x,to));if(open)selectTab(open.id);else makeTab(url,true,to);persist();emit();}});if(!smoke)extras.start();
  blocker.bind(ses,false,details=>siteBypass.observe(details));normalNetwork=new PrivateNetwork({session:ses,gate:false,direct:true,label:'normal',pidFile:path.join(app.getPath('userData'),'tpws-normal.pid'),helper:tpwsHelper,route:siteBypass.route,changed:emit,secureDns:on=>{dnsWants.normal=on;syncDns();}});if(settings.bypassNormal!=='off')applyBypass();registerNotes=target=>require('./release-notes.cjs').register(target,{root:path.join(__dirname,'..'),version:require('../package.json').version,shown:require('./beta-report.cjs').displayVersion(require('../package.json')),t:k=>translate(settings.language,k),run:cmd=>{const report=r=>{if(r?.error||r?.message)feedback('note',{message:r.error||r.message});};if(cmd==='import-arc')importArc().then(report,e=>report({error:e.message}));else if(cmd==='google-signin')offerGoogleSignin(tabs.find(x=>x.id===activeId),true);else if(cmd==='default-browser')Promise.resolve(action('make-default-browser')).then(report,()=>{});else if(cmd==='tour')action('tour');else runFeature(cmd);},discover:()=>({keys:shortcutKeys.current(settings.shortcuts),display:a=>shortcutKeys.display(a,isMac)}),handbook:()=>({lang:settings.language,shortcuts:settings.shortcuts,mac:isMac})});registerNotes(ses);
  setupPrivate();if(settings.privacyEverywhere)applyPrivacyEverywhere();
  // Memory (0.71): what Prism learns from use, encrypted on this Mac; Settings → AI & assistants → Memory.
  userMemory=require('./user-memory.cjs').createUserMemory({file:path.join(app.getPath('userData'),'memory.enc'),safeStorage,settings,emit});userMemory.load().then(()=>emit()).catch(()=>{});app.on('before-quit',()=>{userMemory.flush();});
  ai=require('./ai.cjs').createAI({app,safeStorage,settings,emit,downloads:()=>services.downloads(),saveDownloads:()=>services.persistDownloads(),isPrivate:()=>space==='private',memory:()=>userMemory,afterName:id=>sortDownload(id),...(smoke&&process.env.PRISM_TEST_FAKE_AI?{localRunner:require('../test/fake-ai.cjs').runner}:{})});
  // Translate this page (0.70): Apple's on-device translation, offered in the address field on pages in another language.
  require('./ai-locales.js');translator=require('./page-translate.cjs').createPageTranslator({ai,settings,saveSettings,emit,activeTab:()=>tabs.find(t=>t.id===activeId),
   openSettings:where=>where==='languages'?shell.openExternal('x-apple.systempreferences:com.apple.Localization-Settings.extension').catch(()=>{}):(win.webContents.send('open-panel','ai'))});
  app.on('will-quit',()=>ai?.stop?.());
  savePrompt=require('./password-save.cjs').createSavePrompt({BrowserWindow,ipcMain,parent:()=>win,area:()=>pageArea,glass:host=>{try{require('./native/glass.node').popover?.(host.getNativeWindowHandle());}catch{}return surfaceGlass(host,corners.window);}});
  passwords=createPasswords({forget:rows=>{try{integrations?.forget('passwords',rows);}catch{}},ask:details=>savePrompt.ask({...details,reduceMotion:settings.reduceMotion||false,labels:Object.fromEntries(Object.entries({save:'Save password?',update:'Update password?',username:'Username',password:'Password',never:'Never for This Site',later:'Not Now',saveButton:'Save',updateButton:'Update',note:'Encrypted on this Mac with Keychain',saved:'Password saved',updated:'Password updated',show:'Show password'}).map(([k,v])=>[k,menuLabel(v)]))}),never:origin=>{settings.neverSavePasswords=[...new Set([...(settings.neverSavePasswords||[]),origin])].slice(-500);saveSettings();emit();},app,window:()=>win,settings,readVault,writeVault:entries=>saveEncrypted(vaultFile,entries),importVault:next=>commitWithUndo({...importStore('passwords'),next}),activeTab:()=>tabs.find(t=>t.id===activeId),emit,customPicker:true,confirm:confirmOwner,openApple:async()=>{if(smoke)return;const error=await shell.openPath('/System/Applications/Passwords.app');if(error)throw Error(error);},trash:file=>shell.trashItem(file),fetch:smoke&&process.env.PRISM_TEST_HIBP?require('../test/hibp-stub.cjs'):(url,options)=>require('electron').net.fetch(url,options)});
  pageAssistant=require('./page-assistant.cjs').createPageAssistant({activeTab:()=>tabs.find(t=>t.id===activeId),isPrivate:()=>space==='private',getKey:()=>ai.pageKey(),getProvider:()=>ai.provider(),local:{summarize:input=>ai.summarize(input),translate:input=>ai.translate(input)}});
  // Web Share from the active tab's main frame: re-validated here, then shown in the native macOS share menu.
  // 0.62: passkeys from a phone (iPhone / iCloud Keychain): QR code + Bluetooth (helper src/native/prism-cable) + hybrid tunnel.
  // Diagnostic log of passkey requests (site and result, never keys). Off unless Prism is started with PRISM_PASSKEY_LOG=1;
  // a log left by an older version is removed at launch, because it lists the sites someone signs in to.
  const passkeyLog=require('./passkey-log.cjs').createPasskeyLog({file:path.join(app.getPath('userData'),'passkey-requests.log'),on:process.env.PRISM_PASSKEY_LOG==='1'});
  const phonePasskeys=require('./phone-passkey.cjs').createPhonePasskeys({BrowserWindow,parent:()=>win,translate:text=>translate(settings.language,text),log:passkeyLog,
   helperPath:app.isPackaged?path.join(process.resourcesPath,'prism-cable'):path.join(__dirname,'native/prism-cable')});
  passkeys=require('./passkeys.cjs').createPasskeys({read:readPasskeys,write:rows=>{if(!secureFile(passkeyFile).loaded())throw Error('Passkeys are still unlocking. Try again in a moment.');return saveEncrypted(passkeyFile,rows);},confirmOwner,tabFor:wc=>tabs.find(t=>t.view?.webContents===wc),emit,
   // 0.61.1: every passkey request is noted (site, frame, result; never keys or challenges) so a site that fails can be fixed.
   log:passkeyLog,phone:smoke?null:request=>phonePasskeys.run(request),
   fetchJSON:async url=>{const r=await require('electron').net.fetch(url,{redirect:'error',headers:{accept:'application/json'}});if(!r.ok)throw Error(String(r.status));const text=await r.text();if(text.length>65536)throw Error('too big');return JSON.parse(text);},
   missing:(()=>{const told=new Map();return rpId=>{if(Date.now()-(told.get(rpId)||0)<60000)return;told.set(rpId,Date.now());
    feedback('note',{message:translate(settings.language,'No Prism passkey for this site yet. Passkeys on your iPhone or in iCloud can’t be used in Prism: sign in with your password once, then add a passkey in the site’s security settings.')});};})(),
   choose:async(rpId,rows,withPhone)=>{if(smoke)return 0;const r=await dialog.showMessageBox(win,{message:translate(settings.language,'Choose a passkey'),detail:rpId,buttons:[translate(settings.language,'Cancel'),...rows.map(a=>String(a.userName||a.userDisplayName||'Saved account').slice(0,60)),...(withPhone?[translate(settings.language,'Use a Phone…')]:[])],cancelId:0,defaultId:1});return r.response-1;}});
  ipcMain.handle('prism-passkey',(event,value)=>passkeys.request(event,value));
  // Picture in Picture from a page (any frame): allowed unless the user blocked it for the tab's site.
  ipcMain.handle('prism-pip',event=>{const t=tabs.find(t=>t.view?.webContents===event.sender);if(!t||t.space==='private')return true;const site=require('./site-permissions.cjs').origin(event.sender.getURL());return site?permissions.noted(site,'pip'):true;});
  ipcMain.handle('prism-swipe',swipeRequest);
  // Link clicks (for Peek from pinned tabs) and Shift-click to Peek, reported by page-preload.cjs from a tab's top frame.
  const linkSender=(event,url)=>{const t=tabs.find(t=>t.view?.webContents===event.sender);return t&&event.senderFrame===event.sender.mainFrame&&typeof url==='string'&&/^https?:\/\//i.test(url)&&url.length<8192?t:null;};
  ipcMain.on('prism-link',(event,url)=>{const t=linkSender(event,url);if(t)t.linkClick={url,at:Date.now()};});
  // ⌥-click a picture to catch it onto the board being collected for, and the ⌥ lens that marks pictures with the same
  // vibe (0.71, page-preload.cjs). Top frames of ordinary tabs only; never Private or a Stay-signed-in Private tab.
  const catchTab=event=>{const t=tabs.find(t=>t.view?.webContents===event.sender);return t&&t.space!=='private'&&!t.kept&&event.senderFrame===event.sender.mainFrame&&moodboard?t:null;};
  ipcMain.handle('prism-catch',async(event,v)=>{const t=catchTab(event);const src=typeof v?.src==='string'&&/^(https?:|data:image\/)/.test(v.src)&&v.src.length<4*1024*1024?v.src:'';if(!t||!src)return null;
   try{const r=await moodboard.catchImage({url:src,page:event.sender.getURL(),wc:event.sender,point:{x:+v.x||0,y:+v.y||0}});return {board:r.name,existed:!!r.existed};}
   catch(e){feedback('note',{message:e?.message||menuLabel('Couldn’t save this picture.')});return null;}});
  ipcMain.handle('prism-lens',async(event,v)=>{const t=catchTab(event);if(!t)return {off:true,fits:[]};if(!Array.isArray(v?.srcs))return {fits:[]};try{return await moodboard.lens({srcs:v.srcs.filter(x=>typeof x==='string').slice(0,24),wc:event.sender});}catch{return {fits:[]};}});
  ipcMain.on('prism-peek',(event,url)=>{const t=linkSender(event,url);if(t&&(t.id===activeId||split?.ids.includes(t.id)))peek?.open(url,t.space);});readSystemSwipe();app.on('did-become-active',readSystemSwipe);
  ipcMain.handle('prism-share',(event,value)=>{const t=tabs.find(t=>t.view?.webContents===event.sender);if(!t||t.id!==activeId||event.senderFrame!==event.sender.mainFrame||!value||typeof value!=='object')return false;
   const text=v=>typeof v==='string'?v.slice(0,5000):'';let url='';try{if(value.url){const u=new URL(value.url);if(!['http:','https:','mailto:'].includes(u.protocol))return false;url=u.href;}}catch{return false;}
   const texts=[text(value.title),text(value.text)].filter(Boolean);if(!url&&!texts.length)return false;
   return new Promise(resolve=>{try{new (require('electron').ShareMenu)({...(texts.length?{texts}:{}),...(url?{urls:[url]}:{})}).popup({window:win,callback:()=>resolve(true)});}catch{resolve(false);}});});
  // Prism Shield's rules for a starting frame (shield-preload.cjs). A main frame names its own new address; a frame inside
  // a page is judged by the page it sits in.
  const shieldFrame=(event,value)=>{const wc=event.sender;if(!blocker||!value||typeof value.url!=='string'||value.url.length>8192)return null;const privateMode=wc.session===privateSession||!!keptPrivate&&wc.session===keptPrivate;return {url:value.url,main:!!value.main,top:value.main?value.url:wc.getURL(),privateMode};};
  ipcMain.on('prism-shield-frame',(event,value)=>{const request=shieldFrame(event,value);try{let rules=request?blocker.frame(request):null;if(request&&!request.main&&webPrivacy?.blocks(request.url,request.top))rules={...(rules||{}),noCookies:require('./web-privacy.cjs').NO_COOKIES};event.returnValue=rules;}catch{event.returnValue=null;}});
  ipcMain.handle('prism-shield-dom',(event,value)=>{const request=shieldFrame(event,value);return request?blocker.dom({...request,classes:value.classes,ids:value.ids,hrefs:value.hrefs}):'';});
  // Save password (0.50): a sign-in is offered once it went through. The page reports the login when it is sent; the
  // panel waits for the frame to leave the page, or for the password field to go away, and skips a sign-in that stays
  // on the form (a wrong password). A username from an earlier step of the same site fills in a password-only step.
  // Which permissions a page's site has blocked, read once by page-preload.cjs so undecided ones report "ask" (0.63).
  ipcMain.on('prism-permission-state',event=>{let result=null;try{const t=tabs.find(t=>t.view?.webContents===event.sender);const site=event.senderFrame&&new URL(event.senderFrame.url).origin;
   if(t&&t.space==='private')result={notifications:'block',geolocation:'block',clipboard:'block',midi:'block'};else if(t&&site&&permissions)result=permissions.state(site);}catch{}event.returnValue=result;});
  ipcMain.on('prism-login-username',(event,value)=>{const t=tabs.find(t=>t.view?.webContents===event.sender);if(!t||t.space==='private'||!event.senderFrame||typeof value?.username!=='string')return;let origin;try{origin=new URL(event.senderFrame.url).origin;}catch{return;}t.loginUsername={origin,username:value.username.slice(0,320),at:Date.now()};});
  // 0.56 Save card?: the page's main frame reports a checkout with a card number the person typed. Main checks it
  // again, waits until the page has moved on (a declined card stays on the form) and asks once per page, in the
  // Liquid Glass panel. Only the last four digits are shown; the security code is never read.
  ipcMain.on('prism-card-submitted',(event,value)=>{const t=tabs.find(t=>t.view?.webContents===event.sender);if(!t||t.space==='private'||t.id!==activeId||!settings.offerSaveCards||event.senderFrame!==event.sender.mainFrame)return;
   const wc=event.sender,url=wc.getURL();let origin;try{const u=new URL(url);if(u.protocol!=='https:')return;origin=u.origin;}catch{return;}
   if((settings.neverSaveCards||[]).includes(origin)||(cardDismissed.get(origin)||0)>=3||t.cardOffered===t.navigationVersion)return;
   let v;try{v=validCard({...value,name:String(value?.name||'').trim()||'-'});}catch{return;}if(!String(value?.name||'').trim())v.name='';
   const known=wallet.known(v);if(known?.state==='same')return;
   const seq=(t.cardSeq=(t.cardSeq||0)+1),started=Date.now(),version=t.navigationVersion;
   const check=async()=>{if(t.cardSeq!==seq||wc.isDestroyed())return;let still=false;
    try{still=wc.getURL()!==url?false:await wc.executeJavaScriptInIsolatedWorld(999,[{code:`[...document.querySelectorAll('input')].some(e=>e.value.replace(/[\\s-]/g,'')===${JSON.stringify(v.number)}&&e.getClientRects().length)`}]);}catch{still=false;}
    if(t.cardSeq!==seq)return;if(still){if(Date.now()-started<12000)setTimeout(check,800);return;}
    if(t.id!==activeId||t.space==='private'||t.cardOffered===version)return;t.cardOffered=version;offerCard(origin,v,known).catch(()=>{});};
   setTimeout(check,1200);});
  // 0.72 Save contact?: the reader goes into the page's isolated world once a contact field is typed in; a sent address
  // form is offered after the page has moved on, and after any password or card question.
  const contactTab=event=>{const t=tabs.find(t=>t.view?.webContents===event.sender);return t&&t.space!=='private'&&t.id===activeId&&settings.offerSaveContacts&&event.senderFrame===event.sender.mainFrame?t:null;};
  ipcMain.on('prism-contact-typing',event=>{if(contactTab(event))event.sender.executeJavaScriptInIsolatedWorld(999,[{code:require('./autofill-fields.cjs').contactReaderScript}]).catch(()=>{});});
  ipcMain.on('prism-contact-submitted',(event,value)=>{const t=contactTab(event);if(!t)return;const wc=event.sender,url=wc.getURL();let origin;try{const u=new URL(url);if(u.protocol!=='https:')return;origin=u.origin;}catch{return;}
   if((settings.neverSaveContacts||[]).includes(origin)||(contactDismissed.get(origin)||0)>=3)return;
   let v;try{v=require('./wallet.cjs').address(value);}catch{return;}if(!v.name||!v.street||!(v.city||v.postalCode))return;
   const known=wallet.knownAddress(v);if(known?.state==='same')return;
   const seq=(t.contactSeq=(t.contactSeq||0)+1),started=Date.now(),street=v.street.split('\n')[0];
   const check=async()=>{if(t.contactSeq!==seq||wc.isDestroyed())return;let still=false;
    try{still=wc.getURL()!==url?false:await wc.executeJavaScriptInIsolatedWorld(999,[{code:`[...document.querySelectorAll('input,textarea')].some(e=>e.value.includes(${JSON.stringify(street)})&&e.getClientRects().length)`}]);}catch{}
    if(t.contactSeq!==seq)return;const waited=Date.now()-started;if(still||savePrompt.visible()){if(waited<(still?12000:90000))setTimeout(check,800);return;}
    if(t.id!==activeId||t.space==='private')return;offerContact(origin,v,known).catch(()=>{});};
   setTimeout(check,2500);});
  ipcMain.on('prism-login-submitted',(event,value)=>{const t=tabs.find(t=>t.view?.webContents===event.sender);if(!t||t.space==='private'||t.id!==activeId||!event.senderFrame||event.senderFrame.top!==event.sender.mainFrame)return;
   const frame=event.senderFrame,url=frame.url;let origin;try{origin=new URL(url).origin;}catch{return;}
   if(!value?.username&&t.loginUsername?.origin===origin&&Date.now()-t.loginUsername.at<5*60*1000)value={...value,username:t.loginUsername.username};
   const wc=event.sender,started=Date.now(),seq=(t.loginSeq=(t.loginSeq||0)+1);
   // The offer waits until the password field is gone. Discord and others put a captcha or a code step over the form,
   // and the sign-in finishes on its own after it, so the field is watched for two minutes, not just a few seconds.
   const check=async()=>{if(t.loginSeq!==seq||wc.isDestroyed())return;let still=false;
    try{still=frame.isDestroyed()||frame.url!==url?false:await frame.executeJavaScript(`[...document.querySelectorAll('input[type=password]')].some(e=>e.value&&e.getClientRects().length)`);}catch{still=false;}
    if(t.loginSeq!==seq)return;if(still){const waited=Date.now()-started;if(waited<120000)setTimeout(check,waited<7000?700:1500);return;}
    if(t.id===activeId)passwords.offer(t,value,url).catch(()=>{});};
   setTimeout(check,900);});
  // Chrome Web Store extensions update themselves (0.44; checked when Prism becomes active, at most every 3 hours), so
  // they keep up with the sites they work on. An update reloads the extension and its record follows (extension-loaded).
  await installChromeWebStore({session:ses,extensionsPath:path.join(app.getPath('userData'),'store-extensions'),loadExtensions:false,autoUpdate:!smoke,beforeInstall:async details=>({action:await services.reviewExtension(details.manifest,details.localizedName)?'allow':'deny'})});
  // Widevine for Spotify, Netflix and other protected media (0.54.0): restored tabs must not ask before it is there.
  {const wv=await widevine.ready(2500);bootMark('widevine');if(!wv.available)console.warn('Widevine: '+(wv.reason||'still installing'));}
  win=new BrowserWindow({...(welcomeFlow?.frame()||windowFrame()),minWidth:760,minHeight:560,title:'Prism',...(isMac?{titleBarStyle:'hiddenInset',trafficLightPosition:WINDOW_BUTTONS,transparent:true,backgroundColor:'#00000000'}:{titleBarStyle:'hidden',titleBarOverlay:titleBarOverlay(),autoHideMenuBar:true,backgroundColor:titleBar.color,...(process.platform==='win32'?{icon:path.join(__dirname,'..','assets','Prism.ico')}:{})}),show:false,webPreferences:{preload:path.join(__dirname,'preload.cjs'),nodeIntegration:false,contextIsolation:true,sandbox:true}});
  instagramApp=createInstagramApp({BrowserWindow,parent:win,chromeVersion:process.versions.chrome,onExternal:(url,isPrivate,tabSpace)=>{makeTab(url,true,isPrivate?'private':tabSpace);if(win?.isMinimized())win.restore();win?.show();win?.focus();}});
  require('./window-look.cjs').clearCanvas(win);welcomeFlow?.attach(win);win.webContents.setWindowOpenHandler(()=>({action:'deny'}));bootMark('window');win.once('ready-to-show',()=>{bootMark('ready-to-show');fontServiceCheck();setTimeout(()=>betaReport.offerAfterCrash(win).catch(()=>{}),1500);});if(process.platform==='darwin')try{nativeGlass()?.forceClick?.(win.getNativeWindowHandle(),()=>forceClickLens());}catch{}
  // The trackpad's own finger phases for the sidebar's space swipe (0.69, space-swipe.js).
  if(process.platform==='darwin')try{nativeGlass()?.scrollPhase?.(win.getNativeWindowHandle(),code=>{if(win&&!win.isDestroyed()&&settings.trackpadGestures)win.webContents.send('scroll-phase',code);});}catch{}
  // Right-click editing in Prism's own fields (0.37, edit-menu.cjs).
  const editMenu=wc=>require('./edit-menu.cjs').attachEditMenu(wc,{Menu,window:()=>win,translate:menuLabel});editMenu(win.webContents);
  win.webContents.on('will-navigate',event=>event.preventDefault());
  win.webContents.on('before-input-event',(event,input)=>{if(f6(input)){event.preventDefault();const view=tabs.find(x=>x.id===activeId)?.view;if(view&&!view.webContents.isDestroyed()&&view.getVisible?.()!==false&&win.contentView.children.includes(view))view.webContents.focus();return;}if(layoutKey(event,input))return;if(space!=='private'&&extensionShortcut(input))event.preventDefault();});
  toolWindows=require('./tool-windows.cjs').createToolWindows({WebContentsView,parent:()=>win,snapshot,decorate:wc=>{editMenu(wc);recordShortcuts(wc);},BrowserWindow:process.platform==='darwin'||process.env.PRISM_TEST_PANEL_HOST?BrowserWindow:null,onHost:panelHost,onSection:panelSection,...(smoke?{keepWarmMs:Number(process.env.PRISM_TEST_KEEP_WARM)||3000}:{}),onClosed:(key,reason,section,wasVisible)=>{pageAssistant?.cancel();if(key==='settings')passwords?.closeManager();if(wasVisible){if(reason!=='blur'&&win&&!win.isDestroyed()){win.webContents.focus();popoverReturn={section,seq:++popoverSeq};}emit();}}});
  ipcMain.handle('action',(event,name,value)=>{
    const tool=toolWindows.trusted(event);
    if(tool){if(name==='overlay'||name==='find-close')return {activeId};if(name==='panel-size'){toolWindows.size(value);return;}if(name==='panel-fit'){toolWindows.fit(Number(value));return;}if(name==='close-tool'){toolWindows.closeAll();return;}return action(name,value);}
    if(!win||win.isDestroyed()||event.sender!==win.webContents || event.senderFrame!==win.webContents.mainFrame || event.senderFrame.url!==shellURL)throw new Error('Untrusted sender');
    return action(name,value);
  });
  wallet=require('./wallet.cjs').createWallet({read:readCards,write:rows=>saveEncrypted(walletFile,rows),readAddresses,writeAddresses:rows=>saveEncrypted(addressFile,rows)});
  autofill=require('./autofill.cjs').createAutofill({paused:tab=>!!agentAccess?.acting(tab.id),WebContentsView,ipcMain,window:()=>win,activeTab:()=>tabs.find(t=>t.id===activeId),readVault,wallet,settings,nativeTheme,isOverlay:()=>overlay||toolWindows?.visible(),fillCard:(tab,frame,id,expect)=>fillCard(tab,frame,id,expect).then(notifyFill).catch(()=>{}),
   // 0.72: contacts and "Use Strong Password" from the same list under the field.
   fillContact:(tab,frame,id)=>fillContact(tab,frame,id).then(notifyFill).catch(()=>{}),strongPassword:()=>require('./page-menu.cjs').strongPassword(),
   useStrongPassword:(tab,value)=>tab.space==='private'?null:passwords.saveGenerated(value).then(notifyFill).catch(()=>{})});
  win.on('blur',()=>autofill.dismiss());
  const front=()=>tabs.find(t=>t.id===activeId);win.on('blur',()=>spectrum.focus(false,'',quiet(space)));win.on('focus',()=>{countDay();spectrum.focus(true,front()?.url,quiet(space));beamPrewarm();});
  updater=localUpdater?.snapshot().configured?localUpdater:createUpdater({autoUpdater,app,config:require('./update-config.json'),onChange:emit});updater.schedule(settings.automaticUpdates);if(settings.automaticUpdates&&localUpdater?.snapshot().configured){localUpdater.watchFeed();app.on('did-become-active',()=>localUpdater.resumed());}checkWhatsNew();
  {const mm=require('./memory-manager.cjs');memoryManager=mm.createMemoryManager({app,session:ses,settings,tabs:()=>tabs,activeId:()=>activeId,sleepTab,systemPressure:process.platform==='darwin'?()=>mm.readSystemPressure():undefined});}
  inspector=require('./inspector.cjs').createInspector({WebContentsView,parent:()=>win,changed:()=>{layout();emit();}});
  surfaces=require('./surfaces.cjs').createSurfaces(ipcMain);
  reader=require('./reader.cjs').createReader({WebContentsView,lens:()=>peek,tidy:(input,onPartial)=>ai.readerTidy(input,{onPartial}),surfaces,look:()=>({dark:nativeTheme.shouldUseDarkColors,language:settings.language,reduceMotion:!!settings.reduceMotion||systemPreferences.getAnimationSettings().prefersReducedMotion}),
   openURL:(url,newTab,tabId)=>{const t=tabs.find(x=>x.id===tabId);if(!t||newTab){if(t)openInBackground(url,t);else makeTab(url,true,space);return;}t.view?.webContents.loadURL(url).catch(()=>{});},
   changed:()=>{layout();emit();},prefs:()=>settings.reader,savePrefs:value=>{settings.reader=value;saveSettings();}});
  webApps=require('./web-apps.cjs').createWebApps({dir:process.env.PRISM_WEB_APPS_DIR||undefined,data:process.env.PRISM_WEB_APPS_DATA||null,version:app.getVersion(),appPath:app.isPackaged?null:app.getAppPath()});
  // After an update the launcher copied into each web app is copied again, so they keep starting.
  if(!smoke)setTimeout(()=>webApps.refresh().catch(()=>{}),8000).unref?.();
  beamContext=require('./beam-context.cjs').createBeamContext({tabs:()=>tabs.filter(t=>inSpace(t,space)),activeTab:()=>tabs.find(t=>t.id===activeId),isPrivate:t=>t.space==='private',allowed:()=>settings.beamReadsTabs!==false&&space!=='private'});if(!smoke||process.env.PRISM_TEST_BEAM_CONTEXT==='1')beamContext.start();
  commandBar=require('./command-bar.cjs').createCommandBar({BrowserWindow,parent:()=>win,surfaces,glass:host=>beamGlass(host,require('./command-bar.cjs').RADIUS),behind:beamBehind,entries:commandEntries,finish:commandImages,picks:beamPicks,pick:beamPicked,run:commandRun,suggest:searchSuggestions,decorate:editMenu,ask:beamAsk,image:bytes=>action('image-search',{bytes}),look:()=>({...(ai?.prewarm?.(settings.beamReadsTabs===false?['beam']:['beam','ask']),beamContext?.warm?.(),{}),...beamLook(),dark:nativeTheme.shouldUseDarkColors,language:settings.language,reduceMotion:!!settings.reduceMotion||systemPreferences.getAnimationSettings().prefersReducedMotion})});
  tabPictures=require('./tab-pictures.cjs').createTabPictures({BrowserWindow,surfaces,parent:()=>win,pageArea:()=>pageArea,capture:t=>require('./thumbnail-capture.cjs').captureThumbnail(t),glass:host=>surfaceGlass(host,corners.window),
   tabs:()=>tabs.filter(t=>inSpace(t,space)&&!t.parked),rank:t=>tabSelection.rank(t.id),activeTab:()=>tabs.find(t=>t.id===activeId),select:id=>selectTab(id),previewsOn:()=>settings.tabPreviews!==false,
   icon:url=>{if(space==='private')return '';try{const images=services?.images()||{};return images[url]?.icon||images[new URL(url).origin]?.icon||'';}catch{return '';}},
   look:()=>({dark:nativeTheme.shouldUseDarkColors,language:settings.language,reduceMotion:!!settings.reduceMotion||systemPreferences.getAnimationSettings().prefersReducedMotion})});
  win.on('blur',()=>{tabPictures.cancel();tabPictures.hidePreview();});
  setTimeout(beamPrewarm,4000).unref?.();setTimeout(settingsPrewarm,8000).unref?.();
  media=require('./media.cjs').createMedia({tabs:()=>tabs,visibleIds:()=>split?split.ids:[activeId],emit});
  pip=require('./pip.cjs').createPip({haptic:()=>haptic(),BrowserWindow,WebContentsView,screen,parent:()=>win,surfaces,language:()=>settings.language,savedPlace:()=>settings.pipPlace,savePlace:place=>{settings.pipPlace=place;saveSettings();},onChange:()=>{layout();emit();},reduceMotion:()=>!!settings.reduceMotion||systemPreferences.getAnimationSettings().prefersReducedMotion,
   detach:t=>{win.contentView.removeChildView(t.view);t.view.setVisible(true);t.view._prismVisible=null;t.view._prismBounds=null;t.view._prismRadius=null;},
   attachBack:(t,show)=>{if(!win||win.isDestroyed()||!t.view)return;win.contentView.addChildView(t.view);t.view._prismVisible=null;t.view._prismBounds=null;t.view._prismRadius=null;if(show&&tabs.includes(t))selectTab(t.id);else layout();}});
  findWindow=require('./find-window.cjs').createFindWindow({BrowserWindow,surfaces,parent:()=>win,area:()=>{const t=tabs.find(t=>t.id===activeId);return split?.ids.includes(activeId)&&t?.view?t.view.getBounds():pageArea;},glass:host=>{surfaceGlass(host,corners.window);},reduceMotion:()=>!!settings.reduceMotion||systemPreferences.getAnimationSettings().prefersReducedMotion,look:()=>({dark:nativeTheme.shouldUseDarkColors,language:settings.language}),keys:recordShortcuts,find:value=>action('find',value),closed:()=>closeFind()});
  messageWindow=require('./message-window.cjs').createMessageWindow({BrowserWindow,surfaces,parent:()=>win,area:()=>pageArea,glass:host=>{surfaceGlass(host,corners.window);},reduceMotion:()=>!!settings.reduceMotion||systemPreferences.getAnimationSettings().prefersReducedMotion,dark:()=>nativeTheme.shouldUseDarkColors,pressed:()=>feedback('message-pressed')});
  peek=require('./peek.cjs').createPeek({opened:()=>usedFeature('lens'),pageColor:blankPage,BrowserWindow,WebContentsView,parent:()=>win,pageArea:()=>pageArea,webPreferences:tabSpace=>pageWebPreferences(tabSpace==='private',false,tabSpace),surfaces,openTab:(url,tabSpace)=>{makeTab(url,true,tabSpace);if(win&&!win.isDestroyed()){win.show();win.focus();}},screen,normalize:normalizeAddress,cleanLink:url=>require('./blocker.cjs').cleanLink(url),copy:text=>{clipboard.writeText(text);feedback('link-copied');},
   glass:host=>{surfaceGlass(host,corners.window);},
   savedBounds:()=>{try{return JSON.parse(fs.readFileSync(path.join(app.getPath('userData'),'lens-window.json'),'utf8'));}catch{return null;}},saveBounds:b=>{try{fs.writeFileSync(path.join(app.getPath('userData'),'lens-window.json'),JSON.stringify(b));}catch{}},
   configure:(wc,tabSpace)=>{const isPrivate=tabSpace==='private';blocker?.attach(wc,isPrivate);wc.setZoomFactor(settings.pageZoom);applyPinch(wc);if(isPrivate)wc.setWebRTCIPHandlingPolicy('disable_non_proxied_udp');},
   reduceMotion:()=>!!settings.reduceMotion||systemPreferences.getAnimationSettings().prefersReducedMotion,dark:()=>nativeTheme.shouldUseDarkColors,language:()=>settings.language});
  // Design tools (0.70): only ever opened from the right-click menu, Beam, View → Design Tools or their shortcuts.
  designTools=require('./design-tools.cjs').createDesignTools({BrowserWindow,WebContentsView,screen,clipboard,dialog,shell,nativeImage,ShareMenu:require('electron').ShareMenu,surfaces,parent:()=>win,
   activeTab:()=>tabs.find(x=>x.id===activeId),feedback,label:menuLabel,shortcut:id=>shortcutKeys.accelerator(settings.shortcuts,id),downloadsFolder:()=>settings.downloadDirectory||app.getPath('downloads'),userData:app.getPath('userData'),
   run:(file,args)=>require('node:util').promisify(require('node:child_process').execFile)(file==='open'||file==='xattr'||file==='plutil'?'/usr/bin/'+file:file,args,{timeout:20000}).then(r=>r.stdout),
   webPreferences:tabSpace=>pageWebPreferences(tabSpace==='private'),configure:(wc,tabSpace)=>{const isPrivate=tabSpace==='private';blocker?.attach(wc,isPrivate);if(isPrivate)wc.setWebRTCIPHandlingPolicy('disable_non_proxied_udp');},
   openTab:(url,tabSpace)=>{makeTab(url,true,tabSpace);if(win&&!win.isDestroyed()){win.show();win.focus();}},glass:host=>{surfaceGlass(host,corners.window);},downloadMedia:t=>downloadMedia(t),
   board:()=>typeof moodboard!=='undefined'?moodboard:null,
   reduceMotion:()=>!!settings.reduceMotion||systemPreferences.getAnimationSettings().prefersReducedMotion,dark:()=>nativeTheme.shouldUseDarkColors,language:()=>settings.language});
  app.once('will-quit',()=>designTools?.flush());
  // 0.70: boards, References and on-device labels. Nothing runs until a board opens or a picture is saved.
  references=require('./references.cjs').createReferences({dir:path.join(app.getPath('userData'),'References'),
   thumb:buf=>{try{const img=nativeImage.createFromBuffer(buf);if(img.isEmpty())return null;const {width,height}=img.getSize(),k=Math.min(1,640/Math.max(width,height));return img.resize({width:Math.max(1,Math.round(width*k)),quality:'good'}).toJPEG(82);}catch{return null;}},
   analyze:(ref,file)=>vision?.add(ref.id,file)});
  vision=require('./vision.cjs').createVision({helper:app.isPackaged?path.join(process.resourcesPath,'prism-vision'):path.join(__dirname,'native','prism-vision'),
   onResult:(id,r)=>{try{references.update(id,{labels:r.labels.map(l=>({t:String(l.t||''),c:+l.c||0})),text:r.text,vision:'vision',...(Number.isFinite(r.aesthetic)?{aesthetic:r.aesthetic}:{}),utility:!!r.utility,...(r.focus?{focus:r.focus}:{})},{analysis:true});if(r.print)references.setFeatures(id,r.print);moodboard?.analysed(id);}catch{}}});
  githubShare=require('./github-share.cjs').createGitHubShare({file:path.join(app.getPath('userData'),'github-share.enc'),safeStorage});
  // 0.71: groups, fits and vibes for boards (inspo.cjs), all on this Mac.
  const inspo=require('./inspo.cjs').createInspo({references,ai,image:nativeImage,language:()=>ai?.languageName?.()||'English',members:id=>moodboard?.members(id)||[],boards:()=>moodboard?.boards().filter(b=>!b.ready)||[],log:m=>console.error(m)});
  moodboard=require('./moodboard.cjs').createMoodboard({dir:path.join(app.getPath('userData'),'Moodboards'),BrowserWindow,dialog,clipboard,shell,screen,surfaces,references,vision,share:githubShare,ai,image:nativeImage,isMac,inspo,
   tabs:()=>tabs.filter(t=>t.view&&!t.view.webContents.isDestroyed()&&t.space!=='private'&&!t.kept&&/^https?:/.test(t.url||'')).map(t=>({id:t.id,wc:t.view.webContents,url:t.url,title:t.title})),
   windowLook:o=>require('./window-look.cjs').windowLook(o),glass:host=>surfaceGlass(host,corners.window),
   look:()=>({dark:nativeTheme.shouldUseDarkColors,language:settings.language,reduceMotion:!!settings.reduceMotion||systemPreferences.getAnimationSettings().prefersReducedMotion,accent:accent()}),
   spaces:()=>settings.spaces,currentSpace:()=>space,openTab:(url,tabSpace)=>{makeTab(url,true,tabSpace&&tabSpace!=='private'&&settings.spaces.some(s=>s.id===tabSpace)?tabSpace:space);if(win&&!win.isDestroyed()){win.show();win.focus();}},
   savedBounds:()=>{try{return JSON.parse(fs.readFileSync(path.join(app.getPath('userData'),'board-window.json'),'utf8'));}catch{return null;}},saveBounds:b=>{try{fs.writeFileSync(path.join(app.getPath('userData'),'board-window.json'),JSON.stringify(b));}catch{}},
   log:m=>console.error(m)});
  // Pictures saved before the Vision helper was there get their labels in the background, a little after launch.
  if(vision.available()&&!smoke)setTimeout(()=>{for(const r of references.load().filter(r=>r.vision!=='vision').slice(0,300))vision.add(r.id,references.filePath(r));},45000).unref?.();
  // The window gets state only once its page has loaded (0.39.4): from the start of each load of the shell until it
  // finishes, nothing is sent, then the full state with every icon and card. These are set before the first load; set
  // after it, as before, a state sent while the page was still loading was lost and favorites showed letters.
  win.webContents.on('did-start-navigation',(details,url,inPlace,mainFrame)=>{if((details?.isMainFrame??mainFrame)&&!(details?.isSameDocument??inPlace))stateTransport.hold();});
  win.webContents.on('did-finish-load',()=>{bootMark('shell-loaded');passwords?.closeManager();stateTransport.open();emit();});
  // The sidebar shares its process with Prism's other pages (0.64), so if that process dies, the window loads itself
  // again (the state is sent once the page has loaded) instead of staying blank; the popovers are made fresh on next use.
  win.webContents.on('render-process-gone',(_e,details)=>{if(details?.reason==='clean-exit'||win.isDestroyed())return;console.warn('[Prism] browser window renderer gone: '+details?.reason);setTimeout(()=>{if(!win.isDestroyed()&&!win.webContents.isDestroyed())win.webContents.reload();},250);});
  setupMenu(); await win.loadFile(path.join(__dirname,'index.html'));
  applyAppearance();
  nativeTheme.on('updated',()=>{if(Object.values(settings.siteLook||{}).some(l=>l.dark==='auto'))siteControls?.reapply();applyAppearance();emit();reader?.restyle();peek?.restyle();});
  // The system accent colour follows System Settings live (0.40), where Prism uses it (no tint and no space colour).
  try{systemPreferences.subscribeNotification('AppleColorPreferencesChangedNotification',()=>setTimeout(()=>{applyAppearance();emit();},50));}catch{}
  watchPower();
  await services.restoreExtensions();
  // 0.60: Prism no longer reads Arc's icon database at every launch; Arc icons come over once, with an Arc import.
  win.setWindowButtonVisibility?.(true);
  restoreSession(!smoke||restartTest?sessionStore.load():null);
  win.on('leave-full-screen',()=>{if(htmlFullscreen)exitPageFullscreen();layout();});
  win.on('enter-full-screen',layout);
  // Popovers and Beam live in child windows; they close when the window goes to the Dock so none of them is left
  // behind as its own Dock item or floating window (0.44).
  win.on('minimize',()=>{toolWindows?.closeAll('minimize');commandBar?.hide?.();});
  // Three-finger swipe (when macOS uses three fingers to swipe between pages): right goes back, left forward.
  win.on('swipe',(_event,direction)=>{if(swipeEnabled()&&(direction==='right'||direction==='left'))action(direction==='right'?'back':'forward');});
  win.on('resize',()=>{autofill?.dismiss();layout();toolWindows?.layout();saveFrame();});win.on('move',()=>saveFrame());
  // The Dock menu (0.40): a new tab or a Private tab without going to the window first.
  app.dock?.setMenu(Menu.buildFromTemplate([{label:menuLabel('New Tab'),click:()=>{if(!win)return;win.show();win.focus();makeTab();command('l');}},{label:menuLabel('New Private Tab'),click:()=>{if(!win)return;win.show();win.focus();action('space','private').then(()=>{makeTab();command('l');}).catch(()=>{});}}]));
  win.on('close',async event=>{
    saveFrame(true);if(closingApproved)return;if(essentials.hideInstead(event))return;if(smoke)return;event.preventDefault();if(closingWindow)return;closingWindow=true;try{
    const dirty=(await Promise.all([...tabs,...pulledTabs].filter(t=>t.view).map(t=>holdsInput(t.view.webContents)))).some(Boolean);
    if(dirty||services.hasActiveDownloads()||privateServices.hasActiveDownloads()){const answer=await dialog.showMessageBox(win,{type:'question',message:'Close Prism?',detail:dirty?'Some tabs contain unsaved input. Closing will discard it.':'Downloads are still running. Closing will interrupt them.',buttons:['Keep browsing','Close Prism'],defaultId:0,cancelId:0});if(answer.response!==1){restartRequested=false;installUpdateRequested=false;essentials.stay();return;}}
    for(const t of tabs)captureNavigation(t);await within(Promise.all(tabs.map(t=>captureScroll(t))),1500);persist();sessionStore.flush();flushLibrary();integrations?.flush();await within(Promise.allSettled([...secureFiles.values()].map(store=>store.flush())),10000);await within(beforeQuit(),1500);await within(flushSessions(),2000);if(installUpdateRequested&&localUpdater?.snapshot().configured){if(await localUpdater.install()){services.close();privateServices.close();await privateNetwork.close().catch(()=>{});await normalNetwork?.close().catch(()=>{});app.exit(0);return;}installUpdateRequested=false;emit();return;}closingApproved=true;setTimeout(()=>app.exit(0),8000).unref?.();services.close();privateServices.close();await within(Promise.all([privateNetwork.close(),normalNetwork?.close()]),2500);if(installUpdateRequested){updater.install();return;}if(restartRequested)app.relaunch();win.close();
    }finally{closingWindow=false;}
  });
  win.on('closed',()=>{quitting=true;spectrum.flush();pip?.end('close').catch(()=>{});autofill?.destroy();updater?.close();toolWindows.destroy();tabPictures?.destroy(); clearInterval(timer);sessionStore.close();flushLibrary();for(const t of tabs)if(t.view&&!t.view.webContents.isDestroyed())t.view.webContents.close();win=null;app.quit();setTimeout(()=>app.exit(0),5000).unref?.();});
  // The sleep sweep (every 30 s) does nothing while no background tab is awake (0.40): no page is asked anything and
  // macOS's memory pressure is not read; only tabs past their archive time are filed away.
  let sweeping=false;timer=setInterval(async()=>{if(sweeping)return;if(!tabs.some(t=>t.view&&t.id!==activeId&&!t.pip)){archiveIdle();return;}sweeping=true;try{for(const t of [...tabs]){if(quitting)break;await sleepTab(t);}if(!quitting){await enforceAwakeBudget();await memoryManager?.sweep();archiveIdle();}}finally{sweeping=false;}},30000);
  // Scroll positions for session restore arrive from the page when a scroll ends (page-preload.cjs, 0.40). They used to
  // be asked for every 5 s, forever, even with the window hidden; tab switches, sleep and quit still ask directly.
  // Gmail preview (0.69): the Gmail tab reports its inbox list and messages read in the preview (page-preload.cjs).
  {const gmail=require('./gmail.cjs');const from=event=>{const t=tabs.find(x=>x.view?.webContents===event.sender);return t&&event.senderFrame===event.sender.mainFrame&&t.space!=='private'&&gmail.gmailURL(event.sender.getURL())?t:null;};
   const panelFor=t=>gmailPanel&&gmailPanel.tabId===t.id&&toolWindows?.visible()&&toolWindows.section()==='quick-gmail'?toolWindows.get()?.webContents:null;
   ipcMain.on('prism-gmail-inbox',(event,value)=>{const t=from(event),data=t&&gmail.cleanInbox(value);if(!data)return;gmailInbox.set(t,data);panelFor(t)?.send('gmail-preview',{...data,type:'list',id:gmailPanel.id});});
   ipcMain.on('prism-gmail-message',(event,value)=>{const t=from(event),data=t&&gmail.cleanMessage(value);if(!data)return;panelFor(t)?.send('gmail-preview',{...data,type:'message',id:gmailPanel.id});});}
  // Glance (0.71): Calendar, Notion, Figma and GitHub tabs report what their page lists (page-preload.cjs).
  {const glance=require('./site-glance.cjs');ipcMain.on('prism-glance',(event,value)=>{const t=tabs.find(x=>x.view?.webContents===event.sender);if(!t||event.senderFrame!==event.sender.mainFrame||t.space==='private')return;
    const kind=glance.glanceKind(event.sender.getURL());if(!kind||value?.kind!==kind)return;const data=glance.cleanGlance(kind,value);if(!data)return;glanceData.set(t,data);
    if(glancePanel?.tabId===t.id&&toolWindows?.visible()&&toolWindows.section()==='quick-glance')toolWindows.get()?.webContents.send('glance-preview',{...data,id:glancePanel.id,open:glance.KINDS[kind].open});});}
  ipcMain.on('prism-scrolled',(event,value)=>{const t=tabs.find(x=>x.view?.webContents===event.sender);if(!t||event.senderFrame!==event.sender.mainFrame||t.space==='private'||t.loading||t.restoring)return;
   const scroll=scrollRecord(value,recoveryURL(t.url));if(!scroll||t.recovery?.scroll&&scroll.x===t.recovery.scroll.x&&scroll.y===t.recovery.scroll.y&&scroll.url===t.recovery.scroll.url)return;captureNavigation(t);t.recovery={...t.recovery,scroll};persist();});
  if(welcomeFlow)welcomeFlow.show(win);else win.show();bootMark('shown');localUpdater?.healthy(); emit();if(!smoke)setTimeout(warmFavoriteIcons,3000).unref?.();if(!smoke&&settings.chromiumCheck!==false)setTimeout(()=>chromiumCheck.check().then(noteChromium).catch(()=>{}),6000).unref?.();startIntegrations();applyAgentAccess().catch(error=>console.warn('agents',error?.message||error));externalReady=true;for(const url of pendingExternal.splice(0))receiveExternal(url);
  if(process.argv.includes('--import-arc')&&!smoke) importArc().then(result=>console.log('Arc import:',JSON.stringify(result)));
  // PRISM_TEST_FLOW=<name> runs one flow from test/ on its own (development; smoke profile only).
  if(smoke) require(process.env.PRISM_TEST_FLOW?'../test/'+path.basename(process.env.PRISM_TEST_FLOW):process.env.PRISM_TEST_PRIVATE_PUBLIC==='1'?'../test/private-public-flow.cjs':restartTest?'../test/restart-flow.cjs':process.env.PRISM_TEST_COMPATIBILITY==='1'?'../test/compatibility-flow.cjs':process.env.PRISM_PERFORMANCE==='1'?'../test/performance-flow.cjs':process.env.PRISM_TEST_CREDENTIALS==='1'?'../test/credentials-flow.cjs':process.env.PRISM_TEST_RECOVERY==='1'?'../test/recovery-flow.cjs':process.env.PRISM_TEST_BASICS==='1'?'../test/basics-flow.cjs':process.env.PRISM_BENCHMARK==='1'?'../test/benchmark.cjs':process.env.PRISM_TEST_STORE==='1'?'../test/store.cjs':'../test/smoke.cjs').run({app,win,moodboard:()=>moodboard,designTools:()=>designTools,savePrompt:()=>savePrompt,fillCard:(...a)=>fillCard(...a),fillContact:(...a)=>fillContact(...a),bootMarks,makeTab,selectTab,sleepTab,archiveIdle,spectrum,warmFavoriteIcons,pip:()=>pip,media:()=>media,commandBar:()=>commandBar,peek:()=>peek,library:()=>library,enforceAwakeBudget,action,snapshot,tabs,settings,services,passwords,autofill,wallet,ai,toolWindows,inspector,sessionStore,captureScroll,restoreSession,dispose,privateController:()=>privateNetwork,normalNetwork:()=>normalNetwork,sidePanels:()=>sidePanels,showWhatsNew,whatsNewWindow:()=>whatsNewWindow,checkWhatsNew,passkeys:()=>passkeys,secureFile,devices:()=>devices,setDeviceChooser:f=>{deviceChooser=f;},extensionMenuTemplate:id=>extensionMenuTemplate(id),extensionApi:()=>extensionApi,reader:()=>reader,webApps:()=>webApps,setNaturalScroll:value=>{naturalScroll=value;emit();},setUpdateOverride:value=>{updateOverride=value;emit();},tabPictures:()=>tabPictures,extras:()=>extras,agentAccess:()=>agentAccess,zen:{receiveExternal,lensAnywhere,relockSpaces,spaceLocked,glanceData,currentTabs:()=>tabs,space:()=>space}}).catch(error=>{console.error(error);app.exit(1);});
});
// Windows and Linux hand a link to the running Prism as a command-line argument instead of open-url.
const argvLinks=argv=>isMac?[]:argv.slice(1).filter(a=>/^(https?|prism):/i.test(a));
app.on('second-instance',(_event,argv=[])=>{if(win){if(win.isMinimized())win.restore();win.show();win.focus();}for(const link of argvLinks(argv))receiveExternal(link);});
if(!smoke)for(const link of argvLinks(process.argv))receiveExternal(link);
app.on('window-all-closed',()=>{if(welcomeFlow?.holding())return;app.quit();});
