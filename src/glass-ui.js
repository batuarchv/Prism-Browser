// The glass Prism logo across the interface. Small logos (sidebar, home, Settings) use the pre-rendered image for the
// current theme (assets/prism-glass*.png; since 0.67 made from the 3D renders in design/brand/logo-3d: the small ones are the
// pyramid alone, the large ones the pyramid with its light beam).
// 0.66: the logos are shown at 18-104 px, so they load 64 px (data-glass-logo="") or 256 px (data-glass-logo="large")
// copies instead of the 1024 px render: a decoded 1024 px image is 4 MB in every window that shows it.
(()=>{
 const src=(dark,large)=>`../assets/prism-glass${dark?'-dark':''}-${large?256:64}.png`,dark=()=>document.documentElement.dataset.theme==='dark';
 function apply(){const d=dark();for(const img of document.querySelectorAll('img[data-glass-logo]')){const s=src(d,img.dataset.glassLogo==='large');if(img.getAttribute('src')!==s)img.setAttribute('src',s);}}
 new MutationObserver(apply).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
 window.prismGlassLogo={src:large=>src(dark(),!!large),apply};
})();
