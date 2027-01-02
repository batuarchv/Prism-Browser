// The pictures of Prism on the website and the README (scripts/site-shots): real captures of a test copy on a
// temporary profile, on real, well-known sites.
//   PRISM_TEST_FLOW=site-shots-flow.cjs <electron> . --smoke-test
//   PRISM_SITE_SHOTS_OUT     folder for the pictures and shots.json (default: <temp>/prism-site-shots)
//   PRISM_SITE_SHOTS_SCENES  only these scenes, comma separated (default: every scene)
//   PRISM_SITE_SHOTS_THEMES  light, dark or both (default: both)
//   PRISM_SITE_SHOTS_SITE    a copy of the website's folder, for the scene that shows it (default: site/ beside src/)
// Prints one line per picture and exits by itself: 0 when every scene worked, 1 when one failed, 2 when it could not start.
const path=require('node:path');
exports.run=async ctx=>{const electron=require('electron'),{app}=electron,{win,action}=ctx,t0=Date.now();
 const out=path.resolve(process.env.PRISM_SITE_SHOTS_OUT||path.join(app.getPath('temp'),'prism-site-shots'));
 const list=v=>(v||'').split(/[\s,]+/).filter(Boolean),names=list(process.env.PRISM_SITE_SHOTS_SCENES),themes=list(process.env.PRISM_SITE_SHOTS_THEMES).filter(t=>t==='light'||t==='dark');let code=0,S=null;
 // A scene that never comes back must not keep Prism open for ever.
 const limit=setTimeout(()=>{console.log('[site-shots] gave up after 25 minutes');try{S?.cleanup();}catch{}app.exit(2);},25*60*1000);
 try{S=require('../scripts/site-shots/scenes.cjs')({ctx,win,action,electron,out,site:process.env.PRISM_SITE_SHOTS_SITE?path.resolve(process.env.PRISM_SITE_SHOTS_SITE):''});
  const unknown=names.filter(n=>!S.names().includes(n));if(unknown.length)console.log('[site-shots] no such scene: '+unknown.join(', ')+'. Scenes: '+S.names().join(', '));
  const results=await S.run(names,themes),all=Object.entries(results),failed=all.filter(([,r])=>!/^ok/.test(r));
  console.log('[site-shots] '+(all.length-failed.length)+' of '+all.length+' pictures in '+Math.round((Date.now()-t0)/1000)+' s, in '+out.split(require('node:os').homedir()).join('~')+(failed.length?'. Failed: '+failed.map(([n])=>n).join(', '):''));
  code=failed.length?1:0;}
 catch(error){console.error('[site-shots] stopped',error);code=2;}
 finally{clearTimeout(limit);try{S?.cleanup();}catch{}app.exit(code);}};
