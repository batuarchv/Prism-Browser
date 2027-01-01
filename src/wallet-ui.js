// Settings → AutoFill (0.56): payment cards and contact cards. Rows only ever carry masked card data; Show asks for
// Touch ID in the main process and the number disappears again after 20 seconds or when Settings closes.
(() => {
 const t=key=>window.prismLocale?.t?.(key)??key;
 const passwords=document.querySelector('[data-pane=passwords]');const legacy=passwords?.querySelector(':scope > .info-card');if(legacy){const details=document.createElement('details'),summary=document.createElement('summary');details.className='info-card password-import-help';summary.textContent='Apple Passwords & imports';legacy.querySelector('strong')?.remove();details.append(summary,...legacy.childNodes);legacy.replaceWith(details);}
 const pane=document.querySelector('[data-pane=autofill]');if(!pane)return;
 const el=(tag,props={},...children)=>{const node=Object.assign(document.createElement(tag),props);node.append(...children.filter(c=>c!=null&&c!==false));return node;};
 const field=(label,input)=>el('label',{},el('span',{textContent:t(label)}),input);
 const input=(name,props={})=>el('input',{name,autocomplete:'off',spellcheck:false,...props});
 const pad=n=>String(n).padStart(2,'0');
 const status=el('p',{className:'wallet-status'});status.setAttribute('role','status');
 const say=result=>{status.textContent=result?.error?t(result.error):result?.message?t(result.message):'';status.classList.toggle('error',!!result?.error);return !result?.error;};
 const cardRows=el('div',{className:'wallet-list',id:'wallet-rows'}),contactRows=el('div',{className:'wallet-list',id:'contact-rows'});
 let cards=[],contacts=[],editing=null,hideTimer=null;const revealed=new Map();

 function cardForm(entry){
  const year=new Date().getFullYear();
  const form=el('form',{className:'wallet-form'},
   ...(entry?[]:[field('Card number',input('number',{inputMode:'numeric',required:true,maxLength:23,placeholder:'1234 5678 9012 3456'}))]),
   field('Name on card',input('name',{required:true,maxLength:150,value:entry?.name||''})),
   el('div',{className:'wallet-expiry'},field('Month',input('month',{type:'number',min:1,max:12,required:true,placeholder:'MM',value:entry?pad(entry.month):''})),field('Year',input('year',{type:'number',min:entry?year-25:year,max:year+30,required:true,placeholder:'YYYY',value:entry?.year||''}))),
   field('Nickname (optional)',input('nickname',{maxLength:60,placeholder:t('Work card'),value:entry?.nickname||''})),
   el('div',{className:'wallet-actions'},...(entry?[el('button',{type:'button',className:'secondary',textContent:t('Cancel'),onclick:()=>{editing=null;draw();}})]:[]),el('button',{type:'submit',className:'primary',textContent:t(entry?'Save':'Save card')})));
  // The number is shown in groups of four as it is typed.
  const number=form.elements.number;if(number)number.oninput=()=>{const d=number.value.replace(/\D/g,'').slice(0,19);number.value=d.replace(/(.{4})(?=.)/g,'$1 ');};
  form.onsubmit=async event=>{event.preventDefault();const value=Object.fromEntries(new FormData(form));const result=await act(entry?'wallet-update':'wallet-save',entry?{id:entry.id,...value}:value);if(say(result)){if(!entry){form.reset();addCard.open=false;}editing=null;refresh();}};
  return form;
 }
 function contactForm(entry){
  const form=el('form',{className:'wallet-form contact-form'},
   field('Full name',input('name',{maxLength:150,value:entry?.name||''})),
   el('div',{className:'wallet-expiry'},field('Email',input('email',{type:'email',maxLength:254,value:entry?.email||''})),field('Phone',input('phone',{type:'tel',maxLength:40,value:entry?.phone||''}))),
   field('Company',input('organization',{maxLength:150,value:entry?.organization||''})),
   field('Street address',el('textarea',{name:'street',rows:2,maxLength:300,value:entry?.street||''})),
   el('div',{className:'wallet-expiry'},field('District',input('district',{maxLength:100,value:entry?.district||''})),field('City',input('city',{maxLength:100,value:entry?.city||''}))),
   el('div',{className:'wallet-expiry'},field('State or province',input('state',{maxLength:100,value:entry?.state||''})),field('Postal code',input('postalCode',{maxLength:20,value:entry?.postalCode||''}))),
   field('Country',input('country',{maxLength:60,value:entry?.country||''})),
   el('div',{className:'wallet-actions'},...(entry?[el('button',{type:'button',className:'secondary',textContent:t('Cancel'),onclick:()=>{editing=null;draw();}})]:[]),el('button',{type:'submit',className:'primary',textContent:t(entry?'Save':'Save contact')})));
  form.onsubmit=async event=>{event.preventDefault();const value=Object.fromEntries(new FormData(form));const result=await act('contact-save',entry?{...value,id:entry.id}:value);if(say(result)){if(!entry){form.reset();addContact.open=false;}editing=null;refresh();}};
  return form;
 }
 function cardRow(entry){
  if(editing===entry.id)return el('article',{className:'wallet-row editing'},cardForm(entry));
  const number=revealed.get(entry.id);
  const short={visa:'VISA',mastercard:'',amex:'AMEX',troy:'TROY',discover:'DISC',unionpay:'UPI',jcb:'JCB',diners:'DC',maestro:'MAES',mir:'MIR'};const badge=el('span',{className:'card-brand',textContent:short[entry.brand]??''});badge.title=entry.brandName;badge.dataset.brand=entry.brand;if(entry.brand==='card')badge.append(icon('card'));
  const detail=el('small',{textContent:(number||'•••• '+entry.last4)+' · '+t('Expires')+' '+pad(entry.month)+'/'+String(entry.year).slice(-2)+(entry.nickname?' · '+entry.name:'')});if(number)detail.classList.add('revealed');
  const text=el('span',{},el('strong',{textContent:entry.nickname||entry.name}),detail,entry.expired?el('em',{className:'wallet-flag',textContent:t('Expired')}):null);
  return el('article',{className:'wallet-row'},badge,text,
   makeButton(number?'Hide':'Show',async()=>{if(revealed.has(entry.id)){revealed.delete(entry.id);draw();return;}const result=await act('wallet-reveal',entry.id);if(result?.number){revealed.clear();revealed.set(entry.id,result.number);clearTimeout(hideTimer);hideTimer=setTimeout(()=>{revealed.clear();draw();},20000);draw();}else say(result);}),
   makeButton('Edit',()=>{editing=entry.id;draw();}),
   makeButton('Remove',async()=>{if(say(await act('wallet-remove',entry.id)))refresh();}));
 }
 function contactRow(entry){
  if(editing===entry.id)return el('article',{className:'wallet-row editing'},contactForm(entry));
  return el('article',{className:'wallet-row'},el('span',{className:'contact-mark',textContent:String(entry.label||'•').trim().charAt(0).toUpperCase()||'•'}),el('span',{},el('strong',{textContent:entry.label}),el('small',{textContent:[entry.detail,entry.source==='Contacts'?t('My Card'):''].filter(Boolean).join(' · ')||t('Contact')})),
   makeButton('Edit',()=>{editing=entry.id;draw();}),
   makeButton('Remove',async()=>{if(say(await act('contact-remove',entry.id)))refresh();}));
 }
 function draw(){
  cardRows.replaceChildren(...(cards.length?cards.map(cardRow):[el('p',{className:'wallet-empty',textContent:t('No saved cards yet.')})]));
  contactRows.replaceChildren(...(contacts.length?contacts.map(contactRow):[el('p',{className:'wallet-empty',textContent:t('No saved contacts yet.')})]));
 }
 const addCard=el('details',{className:'wallet-add',id:'wallet-add',name:'wallet-add'},el('summary',{textContent:t('Add a card')}),cardForm(null));
 const addContact=el('details',{className:'wallet-add',name:'wallet-add'},el('summary',{textContent:t('Add a contact')}),contactForm(null));
 const toggle=(key,label,hint)=>{const box=el('input',{type:'checkbox'});box.setAttribute('role','switch');box.dataset.wallet=key;box.onchange=()=>act('set-setting',{key,value:box.checked});return el('label',{className:'setting-row'},el('span',{},t(label),el('small',{textContent:t(hint)})),box);};
 const neverList=el('small'),neverRow=el('div',{className:'setting-row',hidden:true},el('span',{},t('Never offered on'),neverList),el('button',{type:'button',textContent:t('Reset'),onclick:async()=>{await act('set-setting',{key:'neverSaveCards',value:[]});await act('set-setting',{key:'neverSaveContacts',value:[]});}}));
 pane.append(
  el('div',{className:'settings-card'},
   toggle('autofillSuggestions','Suggestions under fields','Saved accounts, cards and contacts appear when you click a field they fit. HTTPS sites only.'),
   toggle('offerSaveCards','Offer to save cards','After you pay on an HTTPS website with a card you typed, ask to save it. Never the security code.'),
   toggle('offerSaveContacts','Offer to save contacts','After you fill in an address form yourself, ask to save it for AutoFill.'),
   neverRow),
  el('h3',{textContent:t('Payment cards')}),el('p',{className:'section-description',textContent:t('Encrypted on this Mac with Keychain. Filling or showing a card asks for Touch ID first.')}),cardRows,addCard,
  el('h3',{textContent:t('Contacts')}),el('p',{className:'section-description',textContent:t('Names, email, phone and address for AutoFill → Contact.')}),contactRows,
  el('div',{className:'wallet-actions start'},el('button',{type:'button',className:'secondary',textContent:t('Add My Card from Contacts'),onclick:async()=>{status.textContent=t('Asking Contacts…');if(say(await act('contact-my-card')))refresh();}}),el('button',{type:'button',className:'secondary',textContent:t('Import from another browser…'),onclick:()=>openPanel('imports')})),
  addContact,status);
 async function refresh(){if(panel!=='autofill')return;const [c,a]=await Promise.all([act('wallet-list'),act('contact-list')]);if(panel!=='autofill')return;cards=Array.isArray(c)?c:[];contacts=Array.isArray(a)?a:[];if(c?.error)say(c);draw();}
 const previous=window.refreshPasswordManager;window.refreshPasswordManager=()=>{previous?.();refresh();};
 const previousClose=window.closePasswordManager;window.closePasswordManager=()=>{revealed.clear();editing=null;clearTimeout(hideTimer);pane.querySelectorAll('form').forEach(f=>f.reset());addCard.open=addContact.open=false;cardRows.replaceChildren();contactRows.replaceChildren();status.textContent='';previousClose?.();};
 window.prism.onState(s=>{for(const box of pane.querySelectorAll('[data-wallet]'))box.checked=!!s.settings[box.dataset.wallet];const never=[...new Set([...(s.settings.neverSaveCards||[]),...(s.settings.neverSaveContacts||[])])];neverRow.hidden=!never.length;neverList.textContent=never.map(o=>String(o).replace(/^https:\/\//,'')).join(', ');
  const priv=s.space==='private';pane.querySelectorAll('input,button,textarea').forEach(node=>node.disabled=priv);if(priv){revealed.clear();cards=[];contacts=[];draw();}});
})();
