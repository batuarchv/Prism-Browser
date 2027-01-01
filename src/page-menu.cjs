// Built on demand; no page script, polling loop, or persistent menu per tab.
const engines=require('./search-engines.cjs');
function webURL(value){try{const u=new URL(value);return /^https?:$/.test(u.protocol)&&!u.username&&!u.password?u.href:null;}catch{return null;}}
// board (0.70, moodboard.cjs; 0.71 boards as collections): {boards:[{id,name,last}], save(id|'new'|'library'), link(url,title), note(text)}:
// one Save Image to Board submenu (the board being collected for first), Add Link/Text to Board. Not in Private.
function pageMenu({wc,params:p,searchEngine,song,tempo,pageTools,clipboard,openTab,bookmark,readLater,inspect,viewSource,pip,translate,translatePage,peek,passwords,autofill,
board,extensions=[],design=null,videoFrame=null,watch=null}){
 const items=[],flags=p.editFlags||{},alive=fn=>()=>{if(!wc.isDestroyed())fn();};
 const addGroup=rows=>{if(!rows.length)return;if(items.length)items.push({type:'separator'});items.push(...rows);};
 const command=(label,method,enabled=true)=>({label,enabled,click:alive(()=>{wc.focus();wc[method]();})});
 const link=webURL(p.linkURL),image=webURL(p.srcURL),saveAs=url=>alive(()=>{require('./save-as.cjs').askNext(url);wc.downloadURL(url);});
 if(p.linkURL)addGroup([...(link?[{label:'Open Link in Background Tab',click:()=>openTab(link,false)},{label:'Open Link in New Tab',click:()=>openTab(link)},...(peek?[{label:'Open Link in Lens',click:()=>peek(link)}]:[]),{label:'Save Link As…',click:saveAs(link)},...(readLater?[{label:'Add Link to Reading List',click:()=>readLater({url:link,title:String(p.linkText||'').trim().slice(0,300)})}]:[]),...(board&&p.mediaType!=='image'?[{label:'Add Link to Board',click:()=>board.link(link,String(p.linkText||'').trim())}]:[])]:[]),{label:'Copy Link Address',click:()=>{const link=String(p.linkURL);let clean=link;try{clean=require('./blocker.cjs').cleanLink(link)||link;}catch{}clipboard.writeText(clean);}}]);
 if(p.mediaType==='image')addGroup([
  ...(p.hasImageContents?[{label:'Copy Image',click:alive(()=>wc.copyImageAt(p.x,p.y))}]:[]),
  ...(image?[{label:'Open Image in New Tab',click:()=>openTab(image)},{label:'Save Image As…',click:saveAs(image)},{label:'Copy Image Address',click:()=>clipboard.writeText(image)},{label:'Search Image with Google',click:()=>openTab('https://lens.google.com/uploadbyurl?url='+encodeURIComponent(image))}]:[]),
  // 0.70 (design-tools.cjs): Send Image To ▸ (only apps this Mac has) and Colors from Image.
  ...(design?.image||[])
 ]);
 if(p.mediaType==='image'&&board&&(image||/^data:image\//.test(p.srcURL||'')))addGroup([{label:'Save Image to Board',submenu:boardRows(board,board.save)}]);
 if(['video','audio'].includes(p.mediaType)&&image)addGroup([{label:'Open Media in New Tab',click:()=>openTab(image)},{label:'Save Media As…',click:saveAs(image)},{label:'Copy Media Address',click:()=>clipboard.writeText(image)}]);
 if(p.isEditable){
  const suggestions=p.inputFieldType==='password'?[]:(p.dictionarySuggestions||[]).slice(0,5);
  // A word the dictionary doesn't know can be taught to it (0.1 Beta), with or without suggestions above.
  if(p.misspelledWord&&p.inputFieldType!=='password')addGroup([...suggestions.map(word=>({label:word,raw:true,click:alive(()=>wc.replaceMisspelling(word))})),{label:'Add to Dictionary',click:alive(()=>wc.session.addWordToSpellCheckerDictionary(p.misspelledWord))}]);
  // 0.56: one AutoFill submenu, like Safari's: Passwords (0.50's Fill Password), Credit Cards and Contact. Menus only
  // ever show names, nicknames and the last four digits; main.cjs reads the card itself after Touch ID.
  const field=p.inputFieldType==='password'||/^(input-(text|email|password|search|telephone|number|url)?|text-area|select-one)$/.test(String(p.formControlType||''))||p.formControlType==='input-email';
  if(field&&(passwords||autofill)){const sections=[];
   if(passwords&&!/^(text-area|select-one)$/.test(String(p.formControlType||''))){const accounts=passwords.accounts()||[];sections.push({label:'Passwords',submenu:[...(accounts.length?accounts.map(a=>({label:a.username||'Saved account',raw:!!a.username,click:()=>passwords.fill(a)})):[{label:'No Saved Passwords for This Site',enabled:false}]),{type:'separator'},...(p.inputFieldType==='password'?[{label:'Suggest Strong Password',click:alive(()=>{wc.focus();wc.insertText(strongPassword());})}]:[]),{label:'Passwords…',click:passwords.open}]});}
   if(autofill&&p.inputFieldType!=='password'){
    const cards=autofill.cards()||[],contacts=autofill.contacts()||[];
    sections.push({label:'Credit Cards',submenu:[...(cards.length?cards.map(c=>({label:c.label,raw:true,sublabel:c.sublabel,enabled:!c.expired,click:()=>autofill.fillCard(c.id)})):[{label:'No Saved Cards',enabled:false}]),{type:'separator'},{label:'Payment Cards…',click:()=>autofill.open('cards')}]});
    sections.push({label:'Contact',submenu:[...(contacts.length?contacts.map(a=>({label:a.label,raw:true,sublabel:a.detail||undefined,click:()=>autofill.fillContact(a.id)})):[{label:'No Saved Contacts',enabled:false}]),{type:'separator'},...(autofill.myCard?[{label:'Add My Card from Contacts',click:autofill.myCard}]:[]),{label:'Contacts…',click:()=>autofill.open('contacts')}]});
   }
   addGroup([{label:'AutoFill',submenu:sections}]);}
  addGroup([command('Undo','undo',!!flags.canUndo),command('Redo','redo',!!flags.canRedo)]);
  addGroup([command('Cut','cut',!!flags.canCut),command('Copy','copy',!!flags.canCopy),command('Paste','paste',!!flags.canPaste),command('Paste and Match Style','pasteAndMatchStyle',!!flags.canPaste),command('Select All','selectAll',!!flags.canSelectAll)]);
 }else if(p.selectionText?.trim())addGroup([command('Copy','copy',!!flags.canCopy)]);
 const selected=String(p.selectionText||'').trim().slice(0,2000);
 if(selected&&p.inputFieldType!=='password')addGroup([...(process.platform==='darwin'&&selected.length<=60?[{label:'Look Up “'+selected.slice(0,45)+(selected.length>45?'…':'')+'”',click:alive(()=>wc.showDefinitionForSelection())}]:[]),{label:'Search '+engines.engineName(searchEngine)+' for “'+selected.slice(0,45)+(selected.length>45?'…':'')+'”',click:()=>openTab(engines.searchURL(selected,searchEngine))}]);
 if(selected&&!p.isEditable&&p.inputFieldType!=='password')addGroup([...(translate?[{label:'Translate Selected Text…',click:translate}]:[]),...(board?[{label:'Add Text to Board',click:()=>board.note(selected)}]:[])]);
 if(!p.isEditable)addGroup([{label:'Back',enabled:wc.navigationHistory.canGoBack(),click:alive(()=>wc.navigationHistory.goBack())},{label:'Forward',enabled:wc.navigationHistory.canGoForward(),click:alive(()=>wc.navigationHistory.goForward())},command('Reload','reload'),...(bookmark?[{label:'Bookmark This Page',click:bookmark}]:[]),...(readLater?[{label:'Add Page to Reading List',click:()=>readLater()}]:[])]);
 // 0.71 (page-watch.cjs): a selected price or status, or the page itself.
 if(watch&&!p.isEditable&&p.inputFieldType!=='password')addGroup([selected&&!watch.on?{label:'Tell Me When This Changes',click:watch.toggle}:{label:'Tell Me When This Page Changes',type:'checkbox',checked:watch.on,click:watch.toggle}]);
 // 0.70: a screenshot of the whole page or what's visible, and the page's note (page-tools.cjs).
 if(pageTools&&!p.isEditable)addGroup([{label:'Take Screenshot',submenu:[{label:'Full Page',click:()=>pageTools.screenshot(true)},{label:'Visible Area',click:()=>pageTools.screenshot(false)}]},...(pageTools.note?[{label:pageTools.hasNote?'Show Page Note':'Add Note to Page…',click:pageTools.note}]:[])]);
 // 0.64: on a YouTube or SoundCloud page, the song goes to Downloads as an MP3 (song-download.cjs).
 // 0.70: while the page plays sound, its tempo and key (listen.cjs) in one item, grouped with the song.
 if(!p.isEditable&&(song||tempo))addGroup([...(song?[{label:'Save Song as MP3',click:song}]:[]),...(tempo?[{label:'Find Tempo and Key',click:tempo}]:[])]);
 if(p.mediaType==='video'&&pip)addGroup([{label:'Picture in Picture',click:pip}]);
 // 0.71 (video-frame.cjs): the video's picture right now. On YouTube the player covers the video, so its whole page has these rows.
 if(videoFrame&&(p.mediaType==='video'||videoFrame.page&&!p.isEditable&&!selected))addGroup([{label:'Copy Video Frame',click:videoFrame.copy},{label:'Save Video Frame',click:videoFrame.save},...(videoFrame.board?[{label:'Save Frame to Board',submenu:boardRows(board,videoFrame.board)}]:[])]);
 // 0.70: one Design Tools ▸ row for the color picker, fonts, all images, mockup overlay and device preview.
 addGroup([...(design?.tools&&!p.isEditable?[design.tools]:[]),...(viewSource&&!p.isEditable&&!p.selectionText&&!p.linkURL&&!p.srcURL?[{label:'View Page Source',click:viewSource}]:[]),...(inspect?[{label:'Inspect Element',click:inspect}]:[])]);
 // Translate this page (0.70): the page in your language, or back to the original. The label comes localized.
 if(!selected&&!p.isEditable&&translatePage)addGroup([{label:translatePage.label,raw:true,click:translatePage.click}]);
 addGroup(extensions);return items;
}
// The boards to save to, the one being collected for first.
function boardRows(board,save){const boards=board?.boards||[];return [...boards.map(b=>({label:b.name,raw:true,type:b.last?'checkbox':undefined,checked:b.last||undefined,click:()=>save(b.id)})),...(boards.length?[{type:'separator'}]:[]),{label:'New Board',click:()=>save('new')},{label:'Everything Only',click:()=>save('library')}];}
// Apple-style: three groups of six letters and digits, joined by dashes, from the system's secure random source.
function strongPassword(random=require('node:crypto').randomInt){const a='abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';const group=()=>Array.from({length:6},()=>a[random(a.length)]).join('');return [group(),group(),group()].join('-');}
module.exports={pageMenu,webURL,strongPassword};
