// 0.63 Private sites that stay signed in: PRISM_TEST_FLOW=private-keep-flow.cjs electron . --smoke-test
// A page counts its visits in localStorage. Ordinary Private forgets it when Private ends; a chosen site keeps it, and
// forgetting the site erases it again.
const http=require('node:http');const delay=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,makeTab,selectTab,action,snapshot})=>{
 const server=http.createServer((_req,res)=>{res.setHeader('content-type','text/html');res.end('<title>x</title><script>localStorage.n=(+localStorage.n||0)+1;document.title="n="+localStorage.n</script>');});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const port=server.address().port,kept=`http://127.0.0.1:${port}/`,other=`http://localhost:${port}/`;
 const title=async t=>{for(let i=0;i<40;i++){const v=t.view?.webContents;if(v&&!v.isDestroyed()&&/^n=/.test(v.getTitle()))return v.getTitle();await delay(150);}return t.view?.webContents?.getTitle?.()||'(none)';};
 const open=async url=>{const t=makeTab(url,true,'private');await delay(600);return t;};
 const check=(label,ok,detail)=>{console.log((ok?'ok ':'FAIL ')+label+' '+(detail||''));if(!ok)throw Error(label+' '+(detail||''));};
 try{
  await action('space','private');await action('private-network',{mode:'direct'});
  let t=await open(kept);check('ordinary private',await title(t)==='n=1'&&!t.kept,await title(t));
  selectTab(t.id);const info=await action('site-private-keep',{on:true});check('popover says kept',info?.keep===true,JSON.stringify(info));
  await delay(1500);check('tab moved to the kept session',t.kept===true&&await title(t)==='n=1',await title(t));
  await action('navigate',kept);await delay(800);check('kept storage grows',await title(t)==='n=2',await title(t));
  await action('end-private');await action('space','private');await action('private-network',{mode:'direct'}).catch(()=>{});
  t=await open(kept);check('survives the end of Private',await title(t)==='n=3'&&t.kept,await title(t));
  const o=await open(other);check('other sites stay ordinary Private',await title(o)==='n=1'&&!o.kept,await title(o));
  selectTab(o.id);await action('navigate',kept);await delay(1500);check('navigating onto a kept site moves the tab',o.kept===true&&await title(o)==='n=4',await title(o));
  await action('private-keep-remove','127.0.0.1');await delay(1500);check('forgetting moves tabs back',!t.kept&&!o.kept);
  selectTab(t.id);await action('site-private-keep',{on:true});await delay(1500);check('forgetting erased what it kept',t.kept===true&&await title(t)==='n=1',await title(t));
  console.log('PRIVATE_KEEP PASS');app.exit(0);
 }catch(error){console.error('PRIVATE_KEEP FAIL',error);app.exit(1);}finally{server.close();}
};
