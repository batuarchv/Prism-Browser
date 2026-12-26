// 0.69 (PRISM_TEST_FLOW=gmail-preview-flow.cjs, with --host-resolver-rules mapping mail.google.com to the local stand-in
// and --ignore-certificate-errors): hovering the Gmail favorite shows the inbox while Gmail is a hidden tab, picks up
// new mail without polling, reads a message in place from the print view (text only, no images) and keeps it unread,
// shows the last list for a sleeping Gmail tab while waking it, and "Open in Gmail" opens that conversation.
const https=require('node:https'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function eventually(check,message,ms=15000){const deadline=Date.now()+ms;while(!await check()){if(Date.now()>deadline)throw Error(message);await wait(120);}}
const mails=[{hex:'18c2f0a1b2c3d4e5',sender:'Ada Lovelace',email:'ada@example.com',subject:'Engine notes for Thursday',snippet:'Here are the revised tables, please check the third column before',time:'09:41',unread:true,body:'Hi Batu,<br><br>Here are the revised tables. Please check the third column before we meet.<p>Thanks,<br>Ada</p><img src="/pixel.gif"><div class="gmail_quote">On Monday you wrote: old text</div>'},
 {hex:'18c2f0a1b2c3d4e6',sender:'GitHub',email:'noreply@github.com',subject:'[Prism-Browser] Release v0.68.0',snippet:'A new release was published',time:'08:12',unread:false,body:'A new release was published.'},
 {hex:'18c2f0a1b2c3d4e7',sender:'Grace Hopper',email:'grace@example.com',subject:'Lunch?',snippet:'Are you free tomorrow at noon',time:'Dec 23',unread:true,attachment:true,body:'Are you free tomorrow at noon?'}];
let pixelHits=0,printHits=0;
const page=()=>`<!doctype html><title>Inbox (${mails.filter(m=>m.unread).length}) - tester@example.com - Gmail</title><script>var GLOBALS=[0,1,2,3,4,5,6,7,8,"ab12cd34ef"];</script>
<div role="navigation"></div><div role="main"><table><tbody id="list"></tbody></table></div><div role="button" data-tooltip="Mark as read" id="mr">r</div><div role="button" data-tooltip="Mark as unread" id="mu">u</div>
<script>let rows=[];function draw(){list.innerHTML=rows.map(m=>'<tr class="zA '+(m.unread?'zE':'zF0')+'" data-hex="'+m.hex+'"><td><div role="checkbox" aria-checked="false"></div></td><td class="yX"><div class="yW"><span email="'+m.email+'" name="'+m.sender+'" class="'+(m.unread?'zF':'yP')+'">'+m.sender+'</span></div></td><td><span class="bog"><span data-thread-id="#thread-f:'+BigInt('0x'+m.hex)+'" data-legacy-thread-id="'+m.hex+'">'+m.subject+'</span></span><span class="y2"> - '+m.snippet+'</span>'+(m.attachment?'<span class="brd"></span>':'')+'</td><td class="xW"><span title="'+m.time+' full">'+m.time+'</span></td></tr>').join('');document.title='Inbox ('+rows.filter(m=>m.unread).length+') - tester@example.com - Gmail';}
async function sync(){const next=await (await fetch('/state')).json();if(JSON.stringify(next)!==JSON.stringify(rows)){rows=next;draw();}}
if(!location.hash)location.hash='#inbox';sync();setInterval(sync,250);
document.addEventListener('click',e=>{const box=e.target.closest('[role=checkbox]');if(box){box.setAttribute('aria-checked',box.getAttribute('aria-checked')==='true'?'false':'true');return;}
 if(e.target.id==='mu'){for(const b of document.querySelectorAll('[role=checkbox][aria-checked=true]'))fetch('/unread?hex='+b.closest('tr').dataset.hex);}});</script>`;
const print=m=>`<html><head><title>Gmail - ${m.subject}</title></head><body><div class="maincontent"><table><tr><td><font size="+1"><b>${m.subject}</b></font></td></tr></table>
<table class="message"><tr><td><font size="-1"><b>${m.sender} </b>&lt;${m.email}&gt;</font></td><td align="right"><font size="-1">${m.time} full</font></td></tr><tr><td colspan="2"><table width="100%"><tr><td><div style="overflow: hidden;"><font size="-1">${m.body}</font></div></td></tr></table></td></tr></table></div></body></html>`;
exports.run=async({action,makeTab,selectTab,sleepTab,tabs,settings,toolWindows,library})=>{let server;try{
 const key=fs.readFileSync(process.env.PRISM_TEST_KEY),cert=fs.readFileSync(process.env.PRISM_TEST_CERT);
 server=https.createServer({key,cert},(q,res)=>{const u=new URL(q.url,'https://mail.google.com');
  if(u.pathname==='/state'){res.setHeader('Content-Type','application/json');res.end(JSON.stringify(mails));return;}
  if(u.pathname==='/pixel.gif'){pixelHits++;res.end();return;}
  if(u.pathname==='/unread'){const m=mails.find(m=>m.hex===u.searchParams.get('hex'));if(m)m.unread=true;res.end('ok');return;}
  if(u.searchParams.get('view')==='pt'){printHits++;assert.equal(u.searchParams.get('ik'),'ab12cd34ef');const m=mails.find(m=>m.hex===u.searchParams.get('th'));assert(m,'print view names the thread');assert.equal(u.searchParams.get('permthid'),'thread-f:'+BigInt('0x'+m.hex));m.unread=false;/* like Gmail counting it as opened */res.setHeader('Content-Type','text/html');res.end(print(m));return;}
  res.setHeader('Content-Type','text/html');res.end(page());});
 await new Promise(r=>server.listen(Number(process.env.PRISM_TEST_PORT||8443),'127.0.0.1',r));
 settings.gmailPreview=true;settings.gmailKeepUnread=true;await action('gmail-add');const b=library().bookmarks.find(x=>x.title==='Gmail');assert(b?.favorite,'Gmail favorite added');
 await action('open-bookmark',b.id);const gmailTab=()=>tabs.find(t=>t.favoriteId===b.id);await eventually(()=>gmailTab()?.view&&!gmailTab().loading,'Gmail loads');
 const other=makeTab('about:blank');selectTab(other.id);await eventually(()=>gmailTab().view.getVisible()===false,'Gmail hidden');
 await wait(2200);// the page reports its list about a second after it settles
 const panel=()=>toolWindows.get()?.webContents;const q=js=>panel().executeJavaScript(js);
 await action('gmail-hover',{id:b.id,anchor:{x:300,y:80}});await eventually(()=>toolWindows.visible()&&toolWindows.section()==='quick-gmail','preview opens');
 await eventually(async()=>await q("document.querySelectorAll('.gm-row').length")===3,'three messages while Gmail is hidden');
 assert.equal(await q("document.querySelector('.gm-count').textContent"),'2 unread');assert.equal(await q("document.querySelectorAll('.gm-row.unread').length"),2);
 assert.equal(await q("document.querySelector('.gm-account').textContent"),'tester@example.com');assert.equal(await q("!!document.querySelector('.gm-row:nth-child(3) .gm-clip')"),true);
 await wait(400);fs.writeFileSync(path.join(__dirname,'../reports/gmail-preview-list.png'),(await panel().capturePage()).toPNG());
 // New mail arrives while Gmail stays hidden: the open preview updates by itself.
 mails.unshift({hex:'18c2f0a1b2c3d4e8',sender:'Linus',email:'linus@example.com',subject:'Patch review',snippet:'Looks good to me',time:'10:02',unread:true,body:'Looks good to me.'});
 await eventually(async()=>await q("document.querySelectorAll('.gm-row').length")===4,'new mail shows up without a new hover',20000);
 // Read the Ada mail in place.
 await q("[...document.querySelectorAll('.gm-row')].find(r=>r.textContent.includes('Ada')).click()");
 await eventually(async()=>(await q("document.querySelector('.gm-r-body:not(.gm-loading)')?.textContent||''")).includes('third column'),'message text in the preview');
 const body=await q("document.querySelector('.gm-r-body:not(.small)').textContent");assert(!body.includes('old text'),'quoted reply left out');assert(body.includes('Thanks,\nAda'),'line breaks kept: '+JSON.stringify(body));
 assert.equal(await q("document.querySelectorAll('.gm-reader img').length"),0);
 await eventually(async()=>(await q("document.querySelector('.gm-r-note')?.textContent||''"))==='Still unread in Gmail.','kept unread',12000);
 assert.equal(mails.find(m=>m.sender==='Ada Lovelace').unread,true,'Ada mail is unread again in Gmail');assert.equal(pixelHits,0,'no tracking pixel loaded');assert.equal(printHits,1);
 // Leaving the preview while reading keeps it open.
 await action('gmail-hover-end');await wait(700);assert.equal(toolWindows.visible(),true,'reading keeps the preview open');
 await q("document.querySelector('.gm-reader').scrollTop=0");fs.writeFileSync(path.join(__dirname,'../reports/gmail-preview-reader.png'),(await panel().capturePage()).toPNG());
 await q("document.querySelector('.gm-back').click()");await eventually(async()=>await q("!document.querySelector('.gm-list').hidden&&document.querySelectorAll('.gm-row').length===4"),'back to the list');
 await action('gmail-hover-end');await eventually(()=>!toolWindows.visible(),'preview closes after hover ends');
 // A sleeping Gmail tab: the last list shows at once and the tab wakes in the background.
 await sleepTab(gmailTab(),true);await eventually(()=>!gmailTab().view,'Gmail asleep');
 await action('gmail-hover',{id:b.id,anchor:{x:300,y:80}});await eventually(()=>toolWindows.visible(),'preview opens for a sleeping tab');
 await eventually(async()=>await q("document.querySelectorAll('.gm-row').length")===4,'last list at once');assert.equal(!!gmailTab().view,true,'Gmail woke');
 // Open in Gmail opens that conversation.
 await q("[...document.querySelectorAll('.gm-row')].find(r=>r.textContent.includes('Grace')).click()");await eventually(async()=>(await q("document.querySelector('.gm-r-body:not(.gm-loading)')?.textContent||''")).includes('noon'),'second message');
 await q("document.querySelector('.gm-r-open').click()");await eventually(()=>gmailTab().view?.webContents.getURL().endsWith('#inbox/18c2f0a1b2c3d4e7'),'opens the conversation');assert.equal(toolWindows.visible(),false);
 console.log('GMAIL_PREVIEW_FLOW_OK');
}catch(e){console.error('GMAIL_PREVIEW_FLOW_FAIL',e&&e.stack||e);process.exitCode=1;}finally{server?.close();require('electron').app.exit(process.exitCode||0);}};
