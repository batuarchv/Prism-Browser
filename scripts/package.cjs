const fs=require('node:fs');const path=require('node:path');const os=require('node:os');const {createRequire}=require('node:module');const {execFileSync}=require('node:child_process');
require('./prepare-extensions.cjs');
(async()=>{
  const root=path.resolve(__dirname,'..');const stage=fs.mkdtempSync(path.join(os.tmpdir(),'prism-package-'));
  // 0.64: build files that are not part of the app (Electron's zip, the licence notices handed to the packager as extra
  // resources) live beside the stage, not in it. Inside it they were packed into app.asar: 115 MB of Electron zip and a
  // second 5 MB copy of the notices in every download.
  const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'prism-package-scratch-'));const manifest=require('../package.json');const resolve=createRequire(path.join(root,'package.json'));const copied=new Set();
  try{
  // Files a dependency ships for developers only (0.64): TypeScript sources and type declarations (.ts/.mts/.cts,
  // e.g. @anthropic-ai/sdk's src/ copy), source maps, and its own readme and changelog. Node never loads them; licences stay.
  const devOnly=p=>/\.(map|[mc]?ts)$/.test(p)||/^(readme|changelog|history)\.(md|markdown)$/i.test(path.basename(p));
  function copyDependency(name,from=resolve){
    if(copied.has(name))return;copied.add(name);
    let resolved;try{resolved=from.resolve(name);}catch{resolved=from.resolve(name+'/package.json');}let dir=path.dirname(resolved);
    while(!fs.existsSync(path.join(dir,'package.json'))||JSON.parse(fs.readFileSync(path.join(dir,'package.json'))).name!==name){const parent=path.dirname(dir);if(parent===dir)throw Error('Cannot locate '+name);dir=parent;}
    fs.cpSync(dir,path.join(stage,'node_modules',name),{recursive:true,filter:p=>!path.relative(dir,p).split(path.sep).includes('node_modules')&&!devOnly(p)});
    const pkg=JSON.parse(fs.readFileSync(path.join(dir,'package.json')));const local=createRequire(path.join(dir,'package.json'));
    for(const dep of Object.keys(pkg.dependencies||{}))copyDependency(dep,local);
  }
  for(const name of Object.keys(manifest.dependencies))copyDependency(name);
  // The current release notes feed the What’s New window (src/update-flow.js).
  {const notes='RELEASE-'+require(path.join(root,'package.json')).version+'.md';if(fs.existsSync(path.join(root,notes)))fs.copyFileSync(path.join(root,notes),path.join(stage,notes));}
  for(const name of ['src','assets','LICENSE','THIRD-PARTY-NOTICES.md','CHANGELOG.md'])fs.cpSync(path.join(root,name),path.join(stage,name),{recursive:true,filter:p=>!/\.icon(set)?$/.test(p)&&!/assets\/blocker\/(lists|.*\.txt$)/.test(p)});
  delete manifest.devDependencies;fs.writeFileSync(path.join(stage,'package.json'),JSON.stringify(manifest,null,2));
  // prism-vision (0.70, on-device picture labels for References): built here on the Mac when it is missing; a build
  // without it still works (the board window then makes colour and shape hints itself).
  const vision=path.join(root,'src/native/prism-vision');
  if(process.platform==='darwin'&&!fs.existsSync(vision))try{execFileSync('xcrun',['swiftc','-parse-as-library','-O','-target','arm64-apple-macos14.0',path.join(root,'src/native/prism-vision.swift'),'-o',vision],{stdio:'inherit'});}catch{console.warn('prism-vision was not built; References will use basic labels.');}
  const {packager}=await import('@electron/packager');
  const electronVersion=require('electron/package.json').version;
  let electronZipDir=process.env.PRISM_ELECTRON_ZIP_DIR;
  if(!electronZipDir&&process.platform==='darwin'){
    const electronApp=path.join(path.dirname(resolve.resolve('electron/package.json')),'dist','Electron.app');
    if(fs.existsSync(path.join(electronApp,'Contents','Info.plist'))){
      electronZipDir=path.join(scratch,'electron-cache');fs.mkdirSync(electronZipDir,{recursive:true});
      const archive=path.join(electronZipDir,`electron-v${electronVersion}-darwin-arm64.zip`);
      execFileSync('/usr/bin/ditto',['-c','-k','--sequesterRsrc','--keepParent',electronApp,archive],{stdio:'inherit'});
    }
  }
  // Electron's and Chromium's own licence notices for the exact version inside (0.34), in Prism.app/Contents/Resources.
  const electronDist=path.join(path.dirname(resolve.resolve('electron/package.json')),'dist'),notices=path.join(scratch,'engine-notices');fs.mkdirSync(notices,{recursive:true});
  fs.copyFileSync(path.join(electronDist,'LICENSE'),path.join(notices,'ELECTRON-LICENSE'));fs.copyFileSync(path.join(electronDist,'LICENSES.chromium.html'),path.join(notices,'LICENSES.chromium.html'));
  // Prism-current.icon (0.69.1) becomes Assets.car: macOS 26+ picks the light, dark, tinted or clear icon from it. The .icns is for older macOS.
  // Files the Finder may hand to Prism (0.1 Beta, essentials.cjs): offered under Open With, never taken over as the default.
  const viewer=(name,types)=>({CFBundleTypeName:name,CFBundleTypeRole:'Viewer',LSHandlerRank:'Alternate',LSItemContentTypes:types});
  const documents=[viewer('Web page',['public.html','public.xhtml']),viewer('PDF document',['com.adobe.pdf']),viewer('Picture',['public.png','public.jpeg','com.compuserve.gif','public.svg-image','org.webmproject.webp']),viewer('Text',['public.plain-text','public.json','public.xml'])];
  const result=await packager({dir:stage,name:'Prism',platform:'darwin',arch:'arm64',electronVersion,out:process.env.PRISM_PACKAGE_OUT||path.join(root,'dist'),overwrite:true,prune:false,extraResource:[path.join(root,'src/native/prism-ai'),path.join(root,'src/native/prism-cable'),path.join(root,'src/native/tpws'),...(fs.existsSync(vision)?[vision]:[]),path.join(notices,'ELECTRON-LICENSE'),path.join(notices,'LICENSES.chromium.html'),path.join(root,'src/native/ZAPRET-LICENSE'),path.join(root,'assets/Prism.sdef')],icon:[path.join(root,'assets','Prism-current.icon'),path.join(root,'assets','Prism-current.icns')],appBundleId:'local.prism.browser',protocols:[{name:'Web links',schemes:['http','https']},{name:'Prism assistant actions',schemes:['prism']}],extendInfo:{NSBluetoothAlwaysUsageDescription:'Prism uses Bluetooth to sign in with passkeys from your phone, and for Bluetooth devices you let sites use.',NSCameraUsageDescription:'Sites you allow can use your camera.',NSMicrophoneUsageDescription:'Sites you allow can use your microphone.',NSLocationWhenInUseUsageDescription:'Sites you allow can request your location.',NSAppleEventsUsageDescription:'Prism reads your own card from Contacts when you choose Add My Card from Contacts.',NSContactsUsageDescription:'Prism reads your own card from Contacts when you choose Add My Card from Contacts.',NSAppleScriptEnabled:true,OSAScriptingDefinition:'Prism.sdef',NSUserActivityTypes:['NSUserActivityTypeBrowsingWeb'],CFBundleDocumentTypes:documents},...(electronZipDir?{electronZipDir}:{})});
  console.log(result.join('\n'));
  // Electron fuses (0.1 Beta), before the VMP and Apple signatures (release-local.cjs signs after this). With these on,
  // anyone could start Prism.app as plain Node (ELECTRON_RUN_AS_NODE), or hand it code through NODE_OPTIONS or
  // --inspect, and that code would run with everything macOS has granted Prism: camera, microphone, Full Disk Access
  // (Safari import) and the Keychain key of the password vault. Prism no longer uses any of them itself: tpws is a
  // plain child process (private-network.cjs) and yt-dlp runs YouTube's code with Deno or Node (song-download.cjs).
  for(const dir of result)await lockFuses(path.join(dir,'Prism.app'));
  }finally{fs.rmSync(stage,{recursive:true,force:true});fs.rmSync(scratch,{recursive:true,force:true});}
})().catch(error=>{console.error(error);process.exit(1);});
async function lockFuses(app){
  let fuses;try{fuses=await import('@electron/fuses');}catch{throw Error('@electron/fuses is missing: run npm install, then build again.');}
  const {flipFuses,getCurrentFuseWire,FuseVersion,FuseV1Options,FuseState}=fuses;
  const off=[FuseV1Options.RunAsNode,FuseV1Options.EnableNodeOptionsEnvironmentVariable,FuseV1Options.EnableNodeCliInspectArguments];
  // castLabs EVS only VMP-signs one fixed fuse wire (electron-releases wiki FAQ, "Binary signature denied" otherwise), so
  // every fuse in that set is written explicitly, the three above off. Fuses outside the set stay at their defaults.
  const on=[FuseV1Options.EnableCookieEncryption,FuseV1Options.EnableEmbeddedAsarIntegrityValidation,FuseV1Options.OnlyLoadAppFromAsar,FuseV1Options.GrantFileProtocolExtraPrivileges];
  const wanted={...Object.fromEntries(off.map(f=>[f,false])),[FuseV1Options.LoadBrowserProcessSpecificV8Snapshot]:false,...Object.fromEntries(on.map(f=>[f,true]))};
  await flipFuses(app,{version:FuseVersion.V1,resetAdHocDarwinSignature:process.platform==='darwin',...wanted});
  const wire=await getCurrentFuseWire(app);const open=Object.entries(wanted).filter(([f,v])=>wire[f]!==(v?FuseState.ENABLE:FuseState.DISABLE)).map(([f])=>f);
  if(open.length)throw Error('Electron fuses not as castLabs EVS expects: '+open.map(f=>FuseV1Options[f]).join(', '));
  console.log('Electron fuses off: '+off.map(f=>FuseV1Options[f]).join(', '));
}
