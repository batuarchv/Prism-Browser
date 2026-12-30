// Editable design tokens are data only; no imported HTML, CSS or JavaScript is executed.
const prismAsset=name=>`../assets/${name}`;
const footer=document.querySelector('.prefs-footer');if(footer)footer.firstChild.textContent='Prism 0.15.3 ';
const prismMark=document.createElement('img');prismMark.className='space-logo';prismMark.dataset.glassLogo='';prismMark.src=window.prismGlassLogo.src();prismMark.alt='Prism';document.querySelector('.space-switcher').prepend(prismMark);
// Every Prism logo is live (0.68, prism-live.js): the still 3D render at rest, ray-traced glass while it moves. In the
// sidebar it leans toward the pointer, follows a swipe between spaces and turns a quarter when the space changes.
const prismMainWindow=!new URLSearchParams(location.search).has('tool');
window.prismSpaceLogo=prismMainWindow&&window.PrismLive?.attach(prismMark,{hover:document.querySelector('.space-switcher')})||null;
// New tab: the glass pyramid, under it (0.69.4) the "prism." wordmark from the profile card, in type, with the dot in the
// accent colour, then the bar.
const startWordmark=document.createElement('div');startWordmark.className='start-wordmark';startWordmark.setAttribute('role','img');startWordmark.setAttribute('aria-label','Prism');startWordmark.innerHTML='prism<span class="start-wordmark-dot"><span>.</span></span>';document.querySelector('.welcome-content').prepend(startWordmark);
const welcomeLogo=document.createElement('img');welcomeLogo.className='welcome-logo';welcomeLogo.dataset.glassLogo='large';welcomeLogo.src=window.prismGlassLogo.src(true);welcomeLogo.alt='';document.querySelector('.welcome-content').prepend(welcomeLogo);
// On the start page it can be spun by hand, and a click switches its light on and off.
if(prismMainWindow)window.PrismLive?.attach(welcomeLogo,{frame:'large',light:true,drag:true,hover:document.querySelector('.welcome-content')});
// data-start while the start page is in front (the active tab has no address): that is when the dot drops in.
if(prismMainWindow)window.prism.onState(next=>{const tab=next.tabs?.find(t=>t.id===next.activeId);document.documentElement.toggleAttribute('data-start',!tab?.url);});
// 0.39: nothing else on the new tab, no favorites or recently closed tabs.
const settingsLogo=document.querySelector('.prefs-title .settings-logo');settingsLogo.dataset.glassLogo='';settingsLogo.src=window.prismGlassLogo.src();
if(!prismMainWindow){const live=window.PrismLive?.attach(settingsLogo,{hover:document.querySelector('.prefs-heading')});if(live)new MutationObserver(()=>{const p=$('preferences');if(!p.hidden&&p.dataset.mode==='settings')setTimeout(()=>live.turn(1),140);}).observe($('preferences'),{attributes:true,attributeFilter:['hidden']});}
const themeEditor=document.createElement('section');themeEditor.dataset.pane='design';themeEditor.hidden=true;
themeEditor.innerHTML='<h2>Design studio</h2><p class="section-description">Find your atmosphere. Make it yours.</p><div id="theme-presets" class="theme-presets"></div><h3>Fine-tune your palette</h3><div class="settings-group design-mode-group"><label class="setting-row"><span>Color mode</span><select id="design-mode"><option value="light">Light</option><option value="dark">Dark</option></select></label></div><div id="design-colors" class="settings-group"></div><div class="manager-actions"><button id="restore-custom">My custom colors</button><button id="theme-import">Import theme…</button><button id="theme-export">Export theme…</button><button id="theme-reset">Reset theme</button></div><p class="section-description design-note">Use Appearance for glass, spacing and sidebar width. Accessibility overrides take priority.</p>';
$('prefs-content').append(themeEditor);
for(const preset of prismPresets){const button=document.createElement('button');button.className='theme-preset';button.type='button';const preview=document.createElement('span');preview.className='theme-swatch';preview.style.background=preset.light[0];for(const [k,i] of [['canvas',0],['side',1],['accent',6]]){preview.style.setProperty('--l-'+k,preset.light[i]);preview.style.setProperty('--d-'+k,preset.dark[i]);}button.title=preset.note;const side=document.createElement('span');side.style.background=preset.light[1];const chip=document.createElement('span');chip.style.background=preset.light[6];preview.append(side,chip);const name=document.createElement('strong');name.textContent=preset.name;const note=document.createElement('small');note.textContent=preset.note;button.append(preview,name,note);button.onclick=()=>act('apply-design-preset',{...presetTheme(preset),radius:editingTheme.radius,rowHeight:editingTheme.rowHeight});$('theme-presets').append(button);}
$('restore-custom').onclick=()=>act('restore-custom-theme');

const designNav=document.createElement('button');designNav.dataset.section='design';designNav.append(icon('brush'),document.createTextNode('Design studio'));designNav.onclick=()=>openPanel('design');$('prefs-nav').append(designNav);
$('appearance-design-link').onclick=event=>{event.preventDefault();openPanel('design');};
let editingTheme,designEditorKey='';
// An accent chosen on top of a theme keeps that theme selected.
const sameTheme=(a,b)=>['light','dark'].every(m=>prismColorKeys.every(k=>k==='accent'||a[m][k].toLowerCase()===b[m][k].toLowerCase()));
function renderDesign(next){
 editingTheme=structuredClone(next.designTheme);document.querySelectorAll('#theme-presets .theme-preset:not(.theme-default)').forEach((button,index)=>prismPresets[index]&&button.setAttribute('aria-pressed',String(sameTheme(editingTheme,presetTheme(prismPresets[index])))));const mode=$('design-mode').value;
 const editorKey=JSON.stringify([mode,editingTheme]);if(editorKey!==designEditorKey){designEditorKey=editorKey;$('design-colors').replaceChildren(...Object.entries(editingTheme[mode]).map(([key,value])=>{const row=document.createElement('label');row.className='setting-row';const label=document.createElement('span');label.textContent=(({canvas:'Page background',sidebar:'Sidebar',surface:'Panels',text:'Text',textSecondary:'Secondary text',border:'Lines',accent:'Accent'})[key]||key);const input=document.createElement('input');input.type='color';input.value=value;input.setAttribute('aria-label',mode+' '+key);input.onchange=()=>{editingTheme[mode][key]=input.value;act('set-design-theme',editingTheme);};row.append(label,input);return row;}));}
 const root=document.documentElement,colors=editingTheme[next.system.dark?'dark':'light'];
 for(const [key,value]of Object.entries(colors))root.style.setProperty('--prism-'+key,value);
 root.style.setProperty('--prism-radius',editingTheme.radius+'px');root.style.setProperty('--prism-row-height',editingTheme.rowHeight+'px');
 root.dataset.space=next.space;root.dataset.collapsed=String(!!next.settings.sidebarCollapsed);if(next.settings.sidebarCollapsed)root.style.setProperty('--sidebar-width','0px');$('space-picker').value=next.space;$('sidebar-toggle')?.setAttribute('aria-expanded',String(!next.settings.sidebarCollapsed));
 const network=next.privateNetwork;$('private-status').textContent=network?.message||'';$('private-profile').value=network?.profile||'standard';
 for(const id of ['network-direct','network-start','network-stop'])$(id).disabled=next.space!=='private'||network?.busy;
 $('network-start').disabled ||= !network?.available;
 $('end-private').hidden=next.space!=='private';$('browser-actions').hidden=next.space==='private';
 for(const id of ['fill-password','bookmark-current','add-bookmark','add-folder','extensions'])$(id).disabled=next.space==='private';
 $('fill-password').disabled=next.space==='private'&&!next.settings.privatePasswords;
}
$('design-mode').onchange=()=>{if(state)renderDesign(state);};
$('theme-import').onclick=()=>act('import-design-theme');$('theme-export').onclick=()=>act('export-design-theme');$('theme-reset').onclick=()=>act('reset-design-theme');
window.prism.onState(renderDesign);
$('space-picker').onchange=e=>{if(panel)closePanel();act('space',e.target.value);};
// 0.32.1: End Private is a small icon (its name stays as the tooltip and for VoiceOver).
{const end=$('end-private');end.classList.add('end-private-icon');end.textContent='';end.append(icon('power'));end.title='End Private';end.setAttribute('aria-label','End Private');}
$('end-private').onclick=()=>act('end-private');
$('network-direct').onclick=()=>act('private-network',{mode:'direct'});
$('network-start').onclick=()=>act('private-network',{mode:'zapret',profile:$('private-profile').value});
$('network-stop').onclick=()=>act('private-network',{mode:'stopped'});
// Bypass in Personal and Work (0.39): the chosen sites as removable chips, plus the live status.
{const sites=()=>state?.settings.bypassSites||[],save=list=>act('set-setting',{key:'bypassSites',value:list});
 const add=value=>{const host=String(value||'').trim();if(host)save([...sites(),host]);};
 $('bypass-add').onsubmit=e=>{e.preventDefault();add($('bypass-site-input').value);$('bypass-site-input').value='';};
 $('bypass-add-current').onclick=()=>{const t=state?.tabs.find(x=>x.id===state.activeId);if(t?.url&&/^https?:/.test(t.url))add(new URL(t.url).hostname);};
 let key='';window.prism.onState(s=>{const mode=s.settings.bypassNormal,n=s.normalNetwork,next=JSON.stringify([mode,s.settings.bypassSites,n?.status,n?.message,n?.hosts]);if(next===key)return;key=next;
  const narrow=mode==='sites';$('bypass-profile-row').hidden=mode==='off';for(const id of ['bypass-sites-row','bypass-sites','bypass-add'])$(id).hidden=!narrow;
  $('bypass-sites').replaceChildren(...(s.settings.bypassSites||[]).map(site=>{const li=document.createElement('li');const name=document.createElement('span');name.textContent=site;const x=document.createElement('button');x.type='button';x.title='Remove '+site;x.setAttribute('aria-label','Remove '+site);x.append(icon('close'));x.onclick=()=>save(sites().filter(v=>v!==site));li.append(symbol('https://'+site,site),name,x);return li;}));
  $('bypass-status').textContent=mode==='off'?'Personal and Work use your normal connection.':!n?.available?'The bypass helper is missing from this copy of Prism.':n.status==='active'?(narrow?`On for ${s.settings.bypassSites.length===1?s.settings.bypassSites[0]:s.settings.bypassSites.length+' sites'} (${n.hosts} domains with companions).`:'On for every site in Personal and Work.'):n.status==='starting'?'Starting the bypass…':n.status==='error'?n.message+' Sites use your normal connection.':'Starting the bypass…';});}
// Private sites that stay signed in (0.63, private-keep.cjs): removing one also erases what it kept.
{let key='';window.prism.onState(s=>{const list=s.settings.privateKeepSites||[],next=list.join('|')+s.settings.language;if(next===key)return;key=next;const ul=$('private-keep-sites');if(!ul)return;ul.hidden=!list.length;const row=ul.previousElementSibling;row?.toggleAttribute('data-none',!list.length);row?.setAttribute('data-none-text',window.prismLocale?.t?.('None')||'None');
 ul.replaceChildren(...list.map(site=>{const li=document.createElement('li');const name=document.createElement('span');name.textContent=site;const x=document.createElement('button');x.type='button';x.title='Remove '+site;x.setAttribute('aria-label','Remove '+site);x.append(icon('close'));x.onclick=()=>act('private-keep-remove',site);li.append(symbol('https://'+site,site),name,x);return li;}));});}
act('state');
const collapseButton=document.createElement('button');collapseButton.id='sidebar-toggle';collapseButton.className='protect';collapseButton.title='Toggle sidebar';collapseButton.setAttribute('aria-label','Toggle sidebar');collapseButton.append(icon('sidebar'));collapseButton.onclick=()=>act('set-setting',{key:'sidebarCollapsed',value:!state.settings.sidebarCollapsed});document.querySelector('header').prepend(collapseButton);
