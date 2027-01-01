// Prism's own pages (PrismUI.ownPage: Discover, What's New, the move from Arc). Their tab, favorite and bookmark wear the
// Prism pyramid instead of a letter, and the address field reads "Prism". Clicking into the field empties it, so you
// type a search or an address over the placeholder; leaving it untouched puts the name back. The field can stay the
// window's chosen element while the keyboard is in the page (a page opened from a menu), and that is not typing in it.
(()=>{if(typeof toolMode!=='undefined'&&toolMode)return;
 const drawn=window.prismOwnIcon;window.prismOwnIcon=url=>PrismUI.ownPage(url)?window.prismGlassLogo.src():drawn?.(url)||'';
 const input=document.getElementById('address'),area=document.getElementById('address-expanded');if(!input)return;
 const own=()=>PrismUI.ownPage(state?.tabs.find(t=>t.id===state.activeId)?.url),fields=[input,area].filter(Boolean);
 // Capturing, so the field is already empty when the expanding field and the suggestions read it.
 input.addEventListener('focus',()=>{if(own()&&input.value===PrismUI.addressText('prism-notes:'))input.value='';},true);
 for(const field of fields)field.addEventListener('blur',()=>setTimeout(()=>{if(own()&&!(fields.includes(document.activeElement)&&document.hasFocus())&&!input.value.trim())input.value=PrismUI.addressText('prism-notes:');},0));
})();
