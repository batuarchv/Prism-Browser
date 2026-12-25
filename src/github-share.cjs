'use strict';
// Share a board as a link (0.70): the board's one-file web page (collection-page.cjs) goes into a public repository
// named prism-boards in the person's OWN GitHub account, and GitHub Pages serves it at
// https://<login>.github.io/prism-boards/<slug>/. Prism runs no server and sees nothing; the person can delete the
// page or the whole repository on GitHub at any time, and Stop sharing removes it from Prism.
// Sign-in is GitHub's device flow (a code to type on github.com), so no password passes through Prism. It needs the
// client ID of Prism's GitHub OAuth App (with Device Flow turned on) in github-share.json; without one, sharing by link
// is hidden and the one-file export still works. The token (scope public_repo) is kept with safeStorage.
const fs=require('node:fs'),path=require('node:path');
const REPO='prism-boards',API='https://api.github.com';
function config(root=__dirname){try{const v=JSON.parse(fs.readFileSync(path.join(root,'github-share.json'),'utf8'));return /^[A-Za-z0-9._-]{8,64}$/.test(v.clientId||'')?{clientId:v.clientId}:null;}catch{return null;}}
// "Moodboard: Spring 2027!" → "moodboard-spring-2027". Turkish letters become their plain forms.
function slugify(name){const map={ç:'c',ğ:'g',ı:'i',İ:'i',ö:'o',ş:'s',ü:'u',Ç:'c',Ğ:'g',Ö:'o',Ş:'s',Ü:'u'};
 const s=String(name||'').replace(/[çğıİöşüÇĞÖŞÜ]/g,c=>map[c]).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60);return s||'board';}
function pageUrl(login,slug){return `https://${login.toLowerCase()}.github.io/${REPO}/${slug}/`;}
function createGitHubShare({file,safeStorage,fetcher=fetch,clientId=()=>config()?.clientId||'',wait=ms=>new Promise(r=>setTimeout(r,ms))}){
 let pending=null;
 async function token(){try{return (await safeStorage.decryptStringAsync(await fs.promises.readFile(file))).result||'';}catch{return '';}}
 async function keep(value){const enc=await safeStorage.encryptStringAsync(value);await fs.promises.mkdir(path.dirname(file),{recursive:true});await fs.promises.writeFile(file+'.tmp',enc,{mode:0o600});await fs.promises.rename(file+'.tmp',file);}
 async function api(method,route,body,tok){const res=await fetcher(API+route,{method,headers:{Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',Authorization:'Bearer '+tok,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
  let data=null;try{data=await res.json();}catch{}return {status:res.status,ok:res.ok,data};}
 // Step 1: a code for the person to enter at github.com/login/device. Step 2 (finishSignIn) waits for them.
 async function startSignIn(){const id=clientId();if(!id)throw Error('Sharing by link isn’t set up in this build.');
  const res=await fetcher('https://github.com/login/device/code',{method:'POST',headers:{Accept:'application/json','Content-Type':'application/json'},body:JSON.stringify({client_id:id,scope:'public_repo'})});
  const d=await res.json().catch(()=>null);if(!res.ok||!d?.device_code)throw Error('GitHub didn’t answer. Try again.');
  pending={device:d.device_code,interval:Math.max(5,d.interval|0),expires:Date.now()+(d.expires_in|0)*1000};return {code:d.user_code,url:d.verification_uri||'https://github.com/login/device',expires:d.expires_in|0};}
 async function finishSignIn(){const id=clientId();let interval=pending?.interval||5;
  while(pending&&Date.now()<pending.expires){await wait(interval*1000);if(!pending)break;
   const res=await fetcher('https://github.com/login/oauth/access_token',{method:'POST',headers:{Accept:'application/json','Content-Type':'application/json'},body:JSON.stringify({client_id:id,device_code:pending.device,grant_type:'urn:ietf:params:oauth:grant-type:device_code'})});
   const d=await res.json().catch(()=>({}));
   if(d.access_token){pending=null;await keep(d.access_token);const me=await api('GET','/user',null,d.access_token);return {login:me.data?.login||''};}
   if(d.error==='slow_down')interval+=5;else if(d.error&&d.error!=='authorization_pending'){pending=null;throw Error(d.error==='access_denied'?'GitHub sign-in was cancelled.':'GitHub sign-in didn’t finish. Try again.');}}
  pending=null;throw Error('The GitHub code expired. Try again.');}
 function cancelSignIn(){pending=null;}
 async function account(){const tok=await token();if(!tok)return null;const me=await api('GET','/user',null,tok);if(me.status===401){await signOut();return null;}return me.ok?{login:me.data.login}:null;}
 async function signOut(){pending=null;await fs.promises.rm(file,{force:true});}
 // Puts the page at prism-boards/<slug>/index.html (creating the repository and turning Pages on the first time) and
 // returns its address. Pages takes about a minute to show a new page.
 async function publish({slug,html,message='Update board from Prism'}){const tok=await token();if(!tok)throw Error('Sign in to GitHub first.');
  const me=await api('GET','/user',null,tok);if(!me.ok)throw Error(me.status===401?'Sign in to GitHub again.':'GitHub didn’t answer. Try again.');const login=me.data.login,s=slugify(slug);
  let repo=await api('GET',`/repos/${login}/${REPO}`,null,tok);
  if(repo.status===404){repo=await api('POST','/user/repos',{name:REPO,description:'Boards shared from Prism',homepage:`https://${login.toLowerCase()}.github.io/${REPO}/`,private:false,auto_init:true,has_issues:false,has_wiki:false,has_projects:false},tok);if(!repo.ok)throw Error('Couldn’t create the prism-boards repository on GitHub.');}
  else if(!repo.ok)throw Error('GitHub didn’t answer. Try again.');
  const branch=repo.data?.default_branch||'main',route=`/repos/${login}/${REPO}/contents/${s}/index.html`;
  const old=await api('GET',route+'?ref='+encodeURIComponent(branch),null,tok);
  const put=await api('PUT',route,{message,content:Buffer.from(html,'utf8').toString('base64'),branch,...(old.ok&&old.data?.sha?{sha:old.data.sha}:{})},tok);
  if(!put.ok)throw Error(put.status===413||put.status===422?'This board is too large to share by link. Save it as a web page instead.':'GitHub didn’t take the page. Try again.');
  const pages=await api('GET',`/repos/${login}/${REPO}/pages`,null,tok);
  if(pages.status===404){const made=await api('POST',`/repos/${login}/${REPO}/pages`,{source:{branch,path:'/'}},tok);if(!made.ok&&made.status!==409)throw Error('The page is on GitHub, but GitHub Pages couldn’t be turned on.');}
  return {url:pageUrl(login,s),login,slug:s,fresh:pages.status===404};}
 async function unpublish({slug}){const tok=await token();if(!tok)throw Error('Sign in to GitHub first.');const me=await api('GET','/user',null,tok);if(!me.ok)throw Error('Sign in to GitHub again.');
  const login=me.data.login,route=`/repos/${login}/${REPO}/contents/${slugify(slug)}/index.html`,old=await api('GET',route,null,tok);if(old.status===404)return {removed:false};
  const del=await api('DELETE',route,{message:'Stop sharing board',sha:old.data.sha},tok);if(!del.ok)throw Error('GitHub didn’t remove the page. Try again.');return {removed:true};}
 return {available:()=>!!clientId(),startSignIn,finishSignIn,cancelSignIn,account,signOut,publish,unpublish};}
module.exports={createGitHubShare,slugify,pageUrl,config,REPO};
