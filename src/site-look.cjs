'use strict';
// Site look (0.71, like Zen's Boosts): per site, a dark mode, a typeface, a colour tint and a person's own CSS, set
// from the site popover under the lock (site-controls-ui.js) and saved as settings.siteLook = {origin: look}. Prism
// applies it with insertCSS on every page of that origin, together with the elements hidden with Erase
// (site-controls.cjs), so nothing runs in the page except a one-line check of whether the site is dark already.
const FONTS={system:'-apple-system,BlinkMacSystemFont,"SF Pro Text","Helvetica Neue",system-ui,sans-serif',serif:'"New York",ui-serif,"Iowan Old Style",Georgia,serif',
 rounded:'ui-rounded,"SF Pro Rounded",-apple-system,system-ui,sans-serif',mono:'ui-monospace,"SF Mono",Menlo,monospace',readable:'"Atkinson Hyperlegible","Verdana",-apple-system,sans-serif'};
const DARK=['on','auto'],MAX_CSS=20000,MAX_SITES=500;
// A typeface is a preset above or "family:<name>" for any font on the Mac (letters, digits, spaces and - only).
function font(value){const v=String(value??'');if(FONTS[v])return v;const m=/^family:([A-Za-z0-9][A-Za-z0-9 \-]{0,47})$/.exec(v.trim());return m?'family:'+m[1].trim():'';}
function normalizeLook(value){if(!value||typeof value!=='object')return null;const out={};
 if(DARK.includes(value.dark))out.dark=value.dark;const f=font(value.font);if(f)out.font=f;
 if(typeof value.tint==='string'&&/^#[0-9a-f]{6}$/i.test(value.tint))out.tint=value.tint.toLowerCase();
 if(typeof value.css==='string'&&value.css.trim())out.css=value.css.slice(0,MAX_CSS);
 return Object.keys(out).length?out:null;}
function normalizeLooks(value){const out={};if(!value||typeof value!=='object')return out;
 for(const [k,v] of Object.entries(value).slice(0,MAX_SITES)){try{const o=new URL(k);if(o.origin!==k||!/^https?:$/.test(o.protocol))continue;}catch{continue;}const look=normalizeLook(v);if(look)out[k]=look;}return out;}
// Sets look[key] = value (or removes it) and returns the cleaned look, or null when nothing is left.
function patchLook(look,key,value){const next={...(look||{})};if(value===''||value==null||value===false)delete next[key];else next[key]=value;return normalizeLook(next);}
const familyStack=f=>f.startsWith('family:')?`"${f.slice(7)}",${FONTS.system}`:FONTS[f];
// Dark mode inverts the page and turns pictures and video back, the way Smart Invert does. A site that is dark
// already (darkCheck marks it) is left alone. "auto" follows the Mac's appearance.
function lookCSS(look,systemDark=false){if(!look)return '';const parts=[];
 if(look.dark==='on'||look.dark==='auto'&&systemDark){const page='html:not([data-prism-dark-site])';
  parts.push(`${page}{filter:invert(.92) hue-rotate(180deg)!important;background:#fff!important}`,
   `${page} :is(img,video,canvas,iframe,embed,object,picture,svg image,[style*="background-image"]):not(picture *){filter:invert(1) hue-rotate(180deg)!important}`);}
 if(look.font)parts.push(`body,body :not(code,pre,kbd,samp,tt,var,i,svg,svg *,math,math *,[class*="icon" i],[class*="material" i],[class*="symbol" i],[class^="fa"],[class*=" fa-"]){font-family:${familyStack(look.font)}!important}`);
 if(look.tint)parts.push(`html::after{content:"";position:fixed;inset:0;pointer-events:none;z-index:2147483647;background:${look.tint};mix-blend-mode:color;opacity:.28}`);
 if(look.css)parts.push(look.css);
 return parts.join('\n');}
// Run in the page's isolated world: marks <html> when the page's own background is dark, so dark mode skips it.
const darkCheck=`(()=>{const lum=el=>{if(!el)return null;const m=getComputedStyle(el).backgroundColor.match(/[\\d.]+/g);if(!m||m.length>3&&+m[3]<.5)return null;const [r,g,b]=m.map(Number);return (0.2126*r+0.7152*g+0.0722*b)/255;};
 const root=document.documentElement;root.removeAttribute('data-prism-dark-site');const l=lum(document.body)??lum(root);if(l!==null&&l<.4||l===null&&matchMedia('(prefers-color-scheme: dark)').matches&&getComputedStyle(root).colorScheme.includes('dark'))root.setAttribute('data-prism-dark-site','');return root.hasAttribute('data-prism-dark-site');})()`;
module.exports={FONTS,normalizeLook,normalizeLooks,patchLook,lookCSS,darkCheck,font};
