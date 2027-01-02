// The handbook's pictures (scripts/handbook-shots): one screenshot per rule of the in-app handbook, taken from a
// temporary profile with made-up sites, so nothing personal can show.
//   PRISM_TEST_FLOW=handbook-shots-flow.cjs <electron> . --smoke-test
//   PRISM_HANDBOOK_OUT     folder for <shot>.png and shots.json (default: <temp>/prism-handbook-shots)
//   PRISM_HANDBOOK_SCENES  only these scenes, comma separated (default: every scene); shots.json keeps the others
//   PRISM_HANDBOOK_REAL_AI=1 / PRISM_HANDBOOK_REAL_BYPASS=1  see scripts/handbook-shots/README.md
// Prints one line per scene and exits by itself: 0 when every scene worked, 1 when one failed, 2 when it could not start.
const path=require('node:path');
exports.run=async ctx=>{const electron=require('electron'),{app}=electron,{win,action}=ctx,t0=Date.now();
 const out=path.resolve(process.env.PRISM_HANDBOOK_OUT||path.join(app.getPath('temp'),'prism-handbook-shots'));
 const names=(process.env.PRISM_HANDBOOK_SCENES||'').split(/[\s,]+/).filter(Boolean);let code=0,S=null;
 // A scene that never comes back must not keep Prism open for ever.
 const limit=setTimeout(()=>{console.log('[handbook] gave up after 15 minutes');try{S?.cleanup();}catch{}app.exit(2);},15*60*1000);
 try{S=require('../scripts/handbook-shots/scenes.cjs')({ctx,win,action,electron,out});
  const unknown=names.filter(n=>!S.names().includes(n));if(unknown.length)console.log('[handbook] no such scene: '+unknown.join(', ')+'. Scenes: '+S.names().join(', '));
  const results=await S.run(names),all=Object.entries(results),failed=all.filter(([,r])=>!/^ok/.test(r));
  console.log('[handbook] '+(all.length-failed.length)+' of '+all.length+' scenes in '+Math.round((Date.now()-t0)/1000)+' s, pictures in '+out.split(require('node:os').homedir()).join('~')+(failed.length?'. Failed: '+failed.map(([n])=>n).join(', '):''));
  code=failed.length?1:0;}
 catch(error){console.error('[handbook] stopped',error);code=2;}
 finally{clearTimeout(limit);try{S?.cleanup();}catch{}app.exit(code);}};
