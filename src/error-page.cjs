// A page that can't be reached (0.1 Beta). Chromium leaves an empty error document behind a failed load, so a mistyped
// or offline address showed a white page and a raw "ERR_…" toast. Prism fills that document with a short, calm page in
// the person's language: what happened, the address, and Try Again (which reloads the same address).
// 0.1.1: the glass pyramid stands above it with its light off, because nothing came through. Try Again sends the light
// through once and loads the address; when the Mac was offline the page does the same by itself once it is back online.
const fs=require('node:fs'),path=require('node:path');
const art=new Map(),picture=name=>{if(!art.has(name)){let data='';try{data='data:image/png;base64,'+fs.readFileSync(path.join(__dirname,'../assets',name)).toString('base64');}catch{}art.set(name,data);}return art.get(name);};
const OFFLINE=[-106,-21,-109];
const STRINGS={
 'This site can’t be reached':{tr:'Bu siteye ulaşılamıyor',es:'No se puede acceder a este sitio',pt:'Não é possível acessar este site',fr:'Impossible d’accéder à ce site',uk:'Не вдається відкрити сайт'},
 'Check the address for a typo.':{tr:'Adreste yazım hatası olup olmadığına bak.',es:'Comprueba si la dirección tiene un error.',pt:'Verifique se o endereço tem um erro de digitação.',fr:'Vérifiez l’adresse.',uk:'Перевірте, чи правильно введено адресу.'},
 'You seem to be offline. Check your Wi-Fi or network.':{tr:'İnternete bağlı değilsin gibi görünüyor. Wi-Fi’ını ya da ağını kontrol et.',es:'Parece que no tienes conexión. Comprueba tu Wi-Fi o red.',pt:'Parece que você está offline. Verifique o Wi-Fi ou a rede.',fr:'Vous semblez hors ligne. Vérifiez votre Wi-Fi ou votre réseau.',uk:'Схоже, немає з’єднання. Перевірте Wi-Fi або мережу.'},
 'The site took too long to answer.':{tr:'Site yanıt vermekte çok gecikti.',es:'El sitio tardó demasiado en responder.',pt:'O site demorou demais para responder.',fr:'Le site a mis trop de temps à répondre.',uk:'Сайт надто довго не відповідав.'},
 'The site refused the connection.':{tr:'Site bağlantıyı reddetti.',es:'El sitio rechazó la conexión.',pt:'O site recusou a conexão.',fr:'Le site a refusé la connexion.',uk:'Сайт відхилив з’єднання.'},
 'The connection isn’t secure, so Prism stopped here.':{tr:'Bağlantı güvenli değil, bu yüzden Prism burada durdu.',es:'La conexión no es segura, así que Prism se detuvo.',pt:'A conexão não é segura, então o Prism parou aqui.',fr:'La connexion n’est pas sécurisée, Prism s’est arrêté ici.',uk:'З’єднання небезпечне, тому Prism зупинився.'},
 'Something went wrong while opening this page.':{tr:'Bu sayfa açılırken bir sorun oldu.',es:'Algo salió mal al abrir esta página.',pt:'Algo deu errado ao abrir esta página.',fr:'Un problème est survenu à l’ouverture de cette page.',uk:'Під час відкриття сторінки сталася помилка.'},
 'Try Again':{tr:'Tekrar Dene',es:'Reintentar',pt:'Tentar novamente',fr:'Réessayer',uk:'Спробувати ще'},
};
const say=(key,lang)=>STRINGS[key]?.[lang]||key;
function reason(code){
 if([-105,-137].includes(code))return 'Check the address for a typo.';
 if([-106,-21,-109].includes(code))return 'You seem to be offline. Check your Wi-Fi or network.';
 if([-7,-118].includes(code))return 'The site took too long to answer.';
 if([-102,-101,-100].includes(code))return 'The site refused the connection.';
 if(code<=-200&&code>-300)return 'The connection isn’t secure, so Prism stopped here.';
 return 'Something went wrong while opening this page.';
}
// Errors the page shouldn't cover: ERR_ABORTED (-3, a stopped or replaced load, a download, a 204) and ERR_BLOCKED_BY_CLIENT (-20, Shield).
const quiet=code=>[-3,-20,-27].includes(code);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const hex=(value,fallback)=>/^#[0-9a-f]{6}$/i.test(String(value||''))?value:fallback;
function render({code,description,url,lang='en',dark=false,colors={}}){
 let host=url;try{host=new URL(url).host||url;}catch{}
 const bg=hex(colors.canvas,dark?'#17191e':'#f4f5f7'),fg=hex(colors.text,dark?'#f3f5f8':'#20252c'),muted=hex(colors.textSecondary,dark?'#b8c0cd':'#5b6573'),accent=hex(colors.accent,dark?'#8bb6e0':'#507fad'),k=dark?'-dark':'';
 return `<head><meta charset="utf-8"><title>${esc(host)}</title><style>html,body{height:100%;margin:0}body{display:flex;align-items:center;justify-content:center;color-scheme:${dark?'dark':'light'};background:radial-gradient(60% 50% at 50% 36%,color-mix(in oklab,${accent} ${dark?13:15}%,transparent),transparent),${bg};color:${fg};font:14px/1.5 -apple-system,BlinkMacSystemFont,"SF Pro Text","Helvetica Neue",sans-serif;-webkit-user-select:none;user-select:none;cursor:default}
main{max-width:420px;padding:32px 32px 7vh;text-align:center;animation:in .34s cubic-bezier(.2,.7,.2,1) both}@keyframes in{from{opacity:0;transform:translateY(6px)}}
.art{position:relative;width:148px;height:112px;margin:0 auto 14px}.art img{position:absolute;left:0;top:-16px;width:148px;height:148px}
.light{-webkit-mask:linear-gradient(100deg,#000 40%,transparent 60%) 100% 0/300% 100% no-repeat;mask:linear-gradient(100deg,#000 40%,transparent 60%) 100% 0/300% 100% no-repeat}
.lit .light{-webkit-mask-position:0 0;mask-position:0 0;transition:-webkit-mask-position .42s cubic-bezier(.3,.2,.2,1),mask-position .42s cubic-bezier(.3,.2,.2,1)}
h1{font-size:21px;font-weight:620;letter-spacing:-.015em;margin:0 0 6px}p{margin:0;color:${muted}}.host{margin-bottom:3px;color:${fg};font-weight:550;word-break:break-all;-webkit-user-select:text;user-select:text}
button{margin-top:22px;height:34px;padding:0 18px;border:0;border-radius:17px;font:600 13px/1 -apple-system,BlinkMacSystemFont,"SF Pro Text",sans-serif;background:${fg};color:${bg};transition:transform .39s cubic-bezier(.2,.9,.3,1.2)}button:active{transform:scale(.95);transition-duration:0s}button:focus-visible{outline:2px solid ${accent};outline-offset:3px}small{display:block;margin-top:20px;color:${muted};font-size:11px;opacity:.8;-webkit-user-select:text;user-select:text}
@media(prefers-reduced-motion:reduce){main{animation:none}.lit .light,button{transition:none}}</style></head>
<body><main><div class="art"><img alt="" src="${picture(`prism-glass-unlit${k}-256.png`)}"><img alt="" class="light" src="${picture(`prism-glass${k}-256.png`)}"></div><h1>${esc(say('This site can’t be reached',lang))}</h1><p class="host">${esc(host)}</p><p>${esc(say(reason(code),lang))}</p><button id="prism-retry" type="button">${esc(say('Try Again',lang))}</button><small>${esc(description||'')}</small></main></body>`;
}
// The script that puts the page into the failed document; Try Again reloads the address that failed.
function script(options){return `(()=>{document.documentElement.innerHTML=${JSON.stringify(render(options))};let going=false;const again=()=>{if(going)return;going=true;document.querySelector('main').classList.add('lit');setTimeout(()=>location.replace(${JSON.stringify(options.url)}),matchMedia('(prefers-reduced-motion: reduce)').matches?0:380);};
document.getElementById('prism-retry').onclick=again;${OFFLINE.includes(options.code)?"addEventListener('online',()=>setTimeout(again,600),{once:true});":''}})()`;}
module.exports={render,script,reason,quiet};
