'use strict';
// Handoff (0.1 Beta groundwork): the page in front is offered to your iPhone, iPad or other Macs as a web-browsing
// activity, and they open it in Safari (or their own default browser). macOS only lets an app advertise activities
// when it is signed with a Team ID, so this starts only on a Developer ID build (signing-status.cjs). Pages coming the
// other way, from Safari on an iPhone, already arrive as ordinary links (open-url) when Prism is the default browser.
// Private tabs and non-web pages are never offered.
const TYPE='NSUserActivityTypeBrowsingWeb';
function shareable(tab){if(!tab||tab.space==='private'||!tab.url)return null;try{const u=new URL(tab.url);if(!/^https?:$/.test(u.protocol)||u.username||u.password)return null;return u.href;}catch{return null;}}
function createHandoff({app,enabled=()=>false,delay=800}={}){
 let current='',timer=null;
 function clear(){clearTimeout(timer);timer=null;if(!current)return;current='';try{app.invalidateCurrentActivity?.();}catch{}}
 // Called whenever the active tab or its address changes. A quick run of changes is offered once.
 function update(tab){const url=enabled()?shareable(tab):null;if(!url)return clear();clearTimeout(timer);timer=null;if(url===current)return;
  timer=setTimeout(()=>{timer=null;current=url;try{app.setUserActivity(TYPE,{},url);}catch{current='';}},delay);timer.unref?.();}
 // A page handed to this Mac from another device: only web addresses are accepted.
 function receive(type,details){if(type!==TYPE)return null;return shareable({url:details?.webpageURL});}
 return {update,clear,receive,current:()=>current};}
module.exports={createHandoff,shareable,TYPE};
