// Sign-ins that survive sleep: PRISM_TEST_FLOW=sleep-signin-flow.cjs electron . --smoke-test
// Discord takes its sign-in out of local storage while it is open and writes it back on beforeunload. A tab that sleeps,
// or is closed, must run that handler, or the site is signed out the next time it opens.
const http=require('node:http');const delay=ms=>new Promise(r=>setTimeout(r,ms));
exports.run=async({app,makeTab,selectTab,sleepTab,tabs})=>{
 const server=http.createServer((_q,r)=>{r.setHeader('content-type','text/html');r.end(`<title>x</title><script>
  let token=localStorage.token||(location.search==='?login'?'T':'');localStorage.removeItem('token');history.replaceState(null,'','/app');document.title=token?'signed in':'signed out';
  addEventListener('beforeunload',()=>{if(token)localStorage.token=token;});</script>`);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${server.address().port}/`;
 const check=(label,ok,detail)=>{console.log((ok?'ok ':'FAIL ')+label+' '+(detail||''));if(!ok)throw Error(label);};
 const title=async t=>{for(let i=0;i<40;i++){const v=t.view?.webContents;if(v&&!v.isDestroyed()&&/signed/.test(v.getTitle()))return v.getTitle();await delay(100);}return '(none)';};
 try{
  const t=makeTab(base+'?login',true);check('signs in',await title(t)==='signed in');
  const other=makeTab(base.replace('127.0.0.1','localhost')+'other',true);await delay(800);
  check('the tab sleeps',await sleepTab(t,true)===true&&!t.view);await delay(800);
  selectTab(t.id);check('still signed in after sleep',await title(t)==='signed in',await title(t));
  selectTab(other.id);await sleepTab(t,true);await delay(800);selectTab(t.id);check('still signed in after a second sleep',await title(t)==='signed in',await title(t));
  console.log('SLEEP SIGNIN PASS');app.exit(0);
 }catch(error){console.error('SLEEP SIGNIN FAIL',error.message);app.exit(1);}finally{server.close();}
};
