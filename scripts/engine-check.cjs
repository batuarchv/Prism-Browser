#!/usr/bin/env node
'use strict';
// Is there a newer engine for Prism? (npm run engine:check, and once a day in .github/workflows/engine.yml)
// Prism runs on castLabs' build of Electron, the one that can play Netflix, Spotify and the like. castLabs publishes
// its builds some time after Electron's own and not for every one of them, so Prism can only move when castLabs has.
// This reads castLabs' list of builds and Electron's own newest version, says where Prism stands, and ends with
// code 1 when a newer castLabs build of the same line is out, which is the moment to update package.json.
// It only reads two public lists.
const {execFileSync}=require('node:child_process'),path=require('node:path');
const CASTLABS='https://github.com/castlabs/electron-releases',TAGS='https://registry.npmjs.org/-/package/electron/dist-tags';
const parse=v=>{const m=/^v?(\d+)\.(\d+)\.(\d+)(-[0-9A-Za-z.]+)?/.exec(String(v||''));return m?{major:+m[1],minor:+m[2],patch:+m[3],pre:m[4]||'',text:m[1]+'.'+m[2]+'.'+m[3]+(m[4]||'')}:null;};
const compare=(a,b)=>a.major-b.major||a.minor-b.minor||a.patch-b.patch||(a.pre===b.pre?0:!a.pre?1:!b.pre?-1:a.pre<b.pre?-1:1);
// package.json names the engine as github:castlabs/electron-releases#v45.5.0+wvcus.
function pinned(pkg){const m=/^github:castlabs\/electron-releases#v(.+)\+wvcus$/.exec(pkg?.devDependencies?.electron||pkg?.dependencies?.electron||'');return m?parse(m[1]):null;}
// The finished builds in `git ls-remote --tags`: refs/tags/v45.5.0+wvcus, newest last. Alphas and betas are left out.
function builds(listing){const seen=new Map();for(const line of String(listing||'').split('\n')){const m=/refs\/tags\/v([0-9][^+^\s]*)\+wvcus(\^\{\})?$/.exec(line.trim()),v=m&&parse(m[1]);if(v&&!v.pre)seen.set(v.text,v);}return [...seen.values()].sort(compare);}
// Where Prism stands: `newer` is the build to move to within the same line, `next` the newest finished build of a
// later line, `upstream` what Electron itself has for this line when castLabs has not caught up with it.
function verdict(now,list,upstream){const same=list.filter(v=>v.major===now.major),newest=same.at(-1)||null,later=list.filter(v=>v.major>now.major).at(-1)||null,theirs=parse(upstream);
 return {now:now.text,newer:newest&&compare(newest,now)>0?newest.text:null,next:later?later.text:null,upstream:theirs&&theirs.major===now.major&&compare(theirs,newest&&compare(newest,now)>0?newest:now)>0?theirs.text:null};}
function report(v){const lines=['Prism’s engine: castLabs Electron '+v.now+'.'];
 if(v.newer)lines.push('A newer castLabs build is out: '+v.newer+'. Update "electron" in package.json to github:castlabs/electron-releases#v'+v.newer+'+wvcus, then build and test.');
 else lines.push('castLabs has nothing newer for this line.');
 if(v.upstream)lines.push('Electron itself is at '+v.upstream+'; castLabs has not published that one'+(v.newer?' either':'')+', so Prism can’t move to it yet.');
 if(v.next)lines.push('castLabs also has a later line: '+v.next+'.');
 return lines.join('\n');}
async function main(){const now=pinned(require(path.join(__dirname,'..','package.json')));if(!now){console.error('package.json does not name a castLabs Electron build.');process.exit(2);}
 const list=builds(execFileSync('git',['ls-remote','--tags',CASTLABS],{encoding:'utf8',timeout:60000,maxBuffer:16*1024*1024}));
 if(!list.length){console.error('castLabs’ list of builds could not be read.');process.exit(2);}
 let upstream=null;try{const r=await fetch(TAGS,{signal:AbortSignal.timeout(15000),headers:{Accept:'application/json'}});if(r.ok)upstream=(await r.json())[now.major+'-x-y']||null;}catch{}
 const v=verdict(now,list,upstream);console.log(report(v));process.exit(v.newer?1:0);}
if(require.main===module)main().catch(error=>{console.error(String(error?.message||error));process.exit(2);});
module.exports={parse,compare,pinned,builds,verdict,report};
