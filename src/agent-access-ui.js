// Settings → Extensions → Agents (0.1 Beta, src/agent-access.cjs): let Claude Code, Codex and other MCP apps use Prism.
// One switch; once it is on, three copy buttons, the apps connected right now, and the key. Settings window only.
// The key itself never comes to this page: the copy buttons ask the main process to put it on the clipboard.
(()=>{if(!new URLSearchParams(location.search).has('tool'))return;
 const pane=document.querySelector('[data-pane=extensions]');if(!pane)return;
 const t=key=>window.prismLocale?.t?.(key)||key,el=(tag,props={},...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids.filter(k=>k!==null&&k!==undefined));return n;};
 const act=(name,value)=>Promise.resolve(window.prism.action(name,value)).catch(()=>null);
 const button=(label,onclick)=>{const b=el('button',{type:'button',textContent:t(label)});b.onclick=async()=>{b.disabled=true;await onclick(b);b.disabled=false;};return b;};
 const row=(title,detail,...controls)=>el('div',{className:'setting-row'},el('span',{},title,detail?el('small',{},detail):null),...controls);
 const copied=b=>{const was=b.textContent;b.textContent=t('Copied');setTimeout(()=>{b.textContent=was;},1400);};
 const copy=kind=>button(kind==='claude'?'Copy Command':kind==='codex'?'Copy Settings':'Copy JSON',async b=>{const r=await act('agent-access-copy',kind);if(r?.copied)copied(b);});

 const sw=el('input',{type:'checkbox',id:'agent-access'});sw.setAttribute('role','switch');sw.onchange=()=>act('set-setting',{key:'agentAccess',value:sw.checked});
 const main=el('label',{className:'setting-row'},el('span',{},t('Let apps use Prism'),el('small',{},t('Claude Code, Codex and other apps that use MCP can open pages, read them, and click and type in your tabs. Each app asks you first. Private, locked spaces and saved passwords stay out of reach.'))),sw);
 const address=el('strong');
 const problem=el('p',{className:'section-description',hidden:true});
 const setup=[row(t('Claude Code'),t('Paste in Terminal, then start Claude Code.'),copy('claude')),
  row(t('Codex'),t('Add to ~/.codex/config.toml.'),copy('codex')),
  row(t('Other apps'),t('For apps that take an MCP server as JSON.'),copy('json')),
  row(t('Address'),null,address)];
 const key=row(t('Key'),t('Apps using the old key stop working until you copy the setup again.'),button('New Key',async()=>{await act('agent-access-new-key');}));
 const head=el('h3',{},t('Agents'),' ',el('span',{className:'experimental-badge'},t('Experimental')));
 const group=el('div',{className:'settings-group',id:'agent-access-card'},main);
 // Apps connected right now get their own short list under the setup, so "Claude Code" never shows twice in one card.
 const liveHead=el('h3',{hidden:true},t('Connected')),liveGroup=el('div',{className:'settings-group',id:'agent-connections',hidden:true});
 pane.append(head,group,problem,liveHead,liveGroup);
 let drawn='';
 const since=ms=>{const m=Math.round((Date.now()-ms)/60000);return m<1?t('Connected just now'):t('Connected {n} min ago').replace('{n}',String(m));};
 window.prism.onState(s=>{const a=s.agentAccess,set=s.settings||{};head.hidden=group.hidden=!a;if(!a)return;
  sw.checked=!!set.agentAccess;
  problem.hidden=!(set.agentAccess&&a.error);problem.textContent=a.error?t('Prism couldn’t start the server.')+' '+a.error:'';
  address.textContent=a.url||'';
  // Rows are rebuilt only when what they show changes, so a "Copied" label isn't wiped by the next state update.
  const on=!!set.agentAccess&&a.on,names=set.agentAllowed||[],list=a.connections||[],sig=JSON.stringify([on,names,list.map(c=>[c.id,c.state,Math.round((Date.now()-c.since)/60000)])]);
  if(sig===drawn)return;drawn=sig;
  // Status lines are a <small> with an id, which settings-info.js leaves visible because they change.
  const live=list.map(c=>{const r=row(c.name,null,button('Disconnect',async()=>{await act('agent-access-disconnect',c.id);}));r.firstChild.append(el('small',{id:'agent-'+c.id,textContent:(c.state==='allowed'?t('Allowed'):t('Asks before its first action'))+' · '+since(c.since)}));return r;});
  const always=names.length?[(()=>{const r=row(t('Always allowed'),null,button('Forget',async()=>{await act('agent-access-forget');}));r.firstChild.append(el('small',{id:'agent-always',textContent:names.join(', ')}));return r;})()]:[];
  group.replaceChildren(main,...(on?[...setup,key]:[]));
  liveHead.hidden=liveGroup.hidden=!on||!(live.length||always.length);liveGroup.replaceChildren(...live,...always);});
})();
