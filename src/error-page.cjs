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
 // Certificate page (0.1 Beta, cert-trust.cjs).
 'This connection isn’t private':{tr:'Bu bağlantı gizli değil',es:'Esta conexión no es privada',pt:'Esta conexão não é privada',fr:'Cette connexion n’est pas privée',uk:'Це з’єднання не приватне'},
 'This site’s certificate expired on {date}.':{tr:'Bu sitenin sertifikasının süresi {date} tarihinde doldu.',es:'El certificado de este sitio caducó el {date}.',pt:'O certificado deste site expirou em {date}.',fr:'Le certificat de ce site a expiré le {date}.',uk:'Термін дії сертифіката цього сайту закінчився {date}.'},
 'This site’s certificate belongs to {name}.':{tr:'Bu sitenin sertifikası {name} adına düzenlenmiş.',es:'El certificado de este sitio pertenece a {name}.',pt:'O certificado deste site pertence a {name}.',fr:'Le certificat de ce site appartient à {name}.',uk:'Сертифікат цього сайту належить {name}.'},
 'Prism doesn’t recognize who issued this site’s certificate.':{tr:'Prism bu sitenin sertifikasını vereni tanımıyor.',es:'Prism no reconoce a quien emitió el certificado de este sitio.',pt:'O Prism não reconhece quem emitiu o certificado deste site.',fr:'Prism ne reconnaît pas l’émetteur du certificat de ce site.',uk:'Prism не розпізнає, хто видав сертифікат цього сайту.'},
 'This site issued its own certificate, so Prism can’t confirm who runs it.':{tr:'Bu site sertifikasını kendi düzenlemiş, bu yüzden Prism siteyi kimin işlettiğini doğrulayamıyor.',es:'Este sitio emitió su propio certificado, así que Prism no puede confirmar quién lo gestiona.',pt:'Este site emitiu o próprio certificado, então o Prism não consegue confirmar quem o opera.',fr:'Ce site a émis son propre certificat, Prism ne peut donc pas confirmer qui le gère.',uk:'Цей сайт сам видав собі сертифікат, тому Prism не може підтвердити, хто ним керує.'},
 'This certificate isn’t valid until {date}. Check your Mac’s clock.':{tr:'Bu sertifika {date} tarihine kadar geçerli değil. Mac’inin saatini kontrol et.',es:'Este certificado no es válido hasta el {date}. Comprueba el reloj de tu Mac.',pt:'Este certificado só é válido a partir de {date}. Verifique o relógio do Mac.',fr:'Ce certificat n’est pas valide avant le {date}. Vérifiez l’horloge de votre Mac.',uk:'Цей сертифікат не дійсний до {date}. Перевірте годинник на Mac.'},
 'This site’s certificate was withdrawn by whoever issued it.':{tr:'Bu sitenin sertifikası, onu veren kuruluş tarafından geri çekildi.',es:'Quien emitió el certificado de este sitio lo ha retirado.',pt:'O certificado deste site foi revogado por quem o emitiu.',fr:'Le certificat de ce site a été retiré par son émetteur.',uk:'Сертифікат цього сайту відкликав той, хто його видав.'},
 'Prism couldn’t verify this site’s certificate.':{tr:'Prism bu sitenin sertifikasını doğrulayamadı.',es:'Prism no pudo verificar el certificado de este sitio.',pt:'O Prism não conseguiu verificar o certificado deste site.',fr:'Prism n’a pas pu vérifier le certificat de ce site.',uk:'Prism не вдалося перевірити сертифікат цього сайту.'},
 'Go Back':{tr:'Geri Dön',es:'Volver',pt:'Voltar',fr:'Revenir',uk:'Назад'},
 'Close':{tr:'Kapat',es:'Cerrar',pt:'Fechar',fr:'Fermer',uk:'Закрити'},
 'Details':{tr:'Ayrıntılar',es:'Detalles',pt:'Detalhes',fr:'Détails',uk:'Докладно'},
 'Hide details':{tr:'Ayrıntıları gizle',es:'Ocultar detalles',pt:'Ocultar detalhes',fr:'Masquer les détails',uk:'Сховати подробиці'},
 'Issued to':{tr:'Kime verildi',es:'Emitido para',pt:'Emitido para',fr:'Délivré à',uk:'Кому видано'},
 'Issued by':{tr:'Veren',es:'Emitido por',pt:'Emitido por',fr:'Délivré par',uk:'Ким видано'},
 'Valid until':{tr:'Son geçerlilik',es:'Válido hasta',pt:'Válido até',fr:'Valide jusqu’au',uk:'Дійсний до'},
 'Fingerprint':{tr:'Parmak izi',es:'Huella digital',pt:'Impressão digital',fr:'Empreinte',uk:'Відбиток'},
 'Error':{tr:'Hata',es:'Error',pt:'Erro',fr:'Erreur',uk:'Помилка'},
 'Visit this site anyway':{tr:'Siteyi yine de ziyaret et',es:'Visitar este sitio de todos modos',pt:'Visitar este site mesmo assim',fr:'Consulter quand même ce site',uk:'Усе одно відкрити сайт'},
 'Prism remembers this until you quit.':{tr:'Prism bunu sen çıkana kadar hatırlar.',es:'Prism lo recuerda hasta que salgas.',pt:'O Prism lembra disso até você sair.',fr:'Prism s’en souvient jusqu’à ce que vous quittiez.',uk:'Prism пам’ятатиме це, доки ви не завершите роботу.'},
 'This site can’t be opened without a valid certificate.':{tr:'Bu site geçerli bir sertifika olmadan açılamaz.',es:'Este sitio no se puede abrir sin un certificado válido.',pt:'Este site não pode ser aberto sem um certificado válido.',fr:'Ce site ne peut pas être ouvert sans certificat valide.',uk:'Цей сайт не можна відкрити без дійсного сертифіката.'},
 // A page on this Mac that is no longer there (local-files.cjs).
 'This file can’t be found':{tr:'Bu dosya bulunamıyor',es:'No se encuentra este archivo',pt:'Não foi possível encontrar este arquivo',fr:'Ce fichier est introuvable',uk:'Не вдається знайти цей файл'},
 'It may have been moved or deleted.':{tr:'Taşınmış ya da silinmiş olabilir.',es:'Puede que se haya movido o eliminado.',pt:'Ele pode ter sido movido ou apagado.',fr:'Il a peut-être été déplacé ou supprimé.',uk:'Можливо, його перемістили або видалили.'},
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
function render({code,description,url,lang='en',dark=false,colors={},file=''}){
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
<body><main><div class="art"><img alt="" src="${picture(`prism-glass-unlit${k}-256.png`)}"><img alt="" class="light" src="${picture(`prism-glass${k}-256.png`)}"></div><h1>${esc(say(file?'This file can’t be found':'This site can’t be reached',lang))}</h1><p class="host">${esc(file||host)}</p><p>${esc(say(file?'It may have been moved or deleted.':reason(code),lang))}</p><button id="prism-retry" type="button">${esc(say('Try Again',lang))}</button><small>${esc(file?'':description||'')}</small></main></body>`;
}
// The script that puts the page into the failed document; Try Again reloads the address that failed.
function script(options){return `(()=>{document.documentElement.innerHTML=${JSON.stringify(render(options))};let going=false;const again=()=>{if(going)return;going=true;document.querySelector('main').classList.add('lit');setTimeout(()=>location.replace(${JSON.stringify(options.url)}),matchMedia('(prefers-reduced-motion: reduce)').matches?0:380);};
document.getElementById('prism-retry').onclick=again;${OFFLINE.includes(options.code)?"addEventListener('online',()=>setTimeout(again,600),{once:true});":''}})()`;}
// The certificate page (0.1 Beta, cert-trust.cjs): the same unlit pyramid, one sentence about what is wrong with the
// certificate, and Go Back. Details opens a card under the button without moving what is above it; the way through is
// a quiet link under that card, and is left out where the site or the certificate rules it out.
// info: {kind,error,issuedTo,issuedBy,validFrom,validUntil,fingerprint}; leave: 'back', 'again' or 'close'.
const CERT_LINES={expired:'This site’s certificate expired on {date}.',name:'This site’s certificate belongs to {name}.',authority:'Prism doesn’t recognize who issued this site’s certificate.',self:'This site issued its own certificate, so Prism can’t confirm who runs it.',early:'This certificate isn’t valid until {date}. Check your Mac’s clock.',revoked:'This site’s certificate was withdrawn by whoever issued it.'};
const LOCALES={en:'en-US',tr:'tr-TR',es:'es-ES',pt:'pt-BR',fr:'fr-FR',uk:'uk-UA'};
function certLine(info,lang){const day=ms=>Number.isFinite(ms)?new Date(ms).toLocaleDateString(LOCALES[lang]||'en-US',{year:'numeric',month:'long',day:'numeric'}):'';
 const date=info.kind==='early'?day(info.validFrom):day(info.validUntil),line=CERT_LINES[info.kind];
 if(!line||/\{date\}/.test(line)&&!date||/\{name\}/.test(line)&&!info.issuedTo)return say('Prism couldn’t verify this site’s certificate.',lang);
 return say(line,lang).replace('{date}',date).replace('{name}',info.issuedTo);}
function renderCertificate({info,url,lang='en',dark=false,colors={},proceed=false,leave='back'}){
 colors=colors||{};
 let host=url;try{host=new URL(url).host||url;}catch{}
 const bg=hex(colors.canvas,dark?'#17191e':'#f4f5f7'),fg=hex(colors.text,dark?'#f3f5f8':'#20252c'),muted=hex(colors.textSecondary,dark?'#b8c0cd':'#5b6573'),accent=hex(colors.accent,dark?'#8bb6e0':'#507fad'),k=dark?'-dark':'';
 const until=Number.isFinite(info.validUntil)?new Date(info.validUntil).toLocaleDateString(LOCALES[lang]||'en-US',{year:'numeric',month:'long',day:'numeric'}):'';
 const rows=[['Issued to',info.issuedTo],['Issued by',info.issuedBy],['Valid until',until],['Fingerprint',info.fingerprint,'mono'],['Error',info.error,'mono']].filter(r=>r[1]);
 return `<head><meta charset="utf-8"><title>${esc(host)}</title><style>html,body{height:100%;margin:0}body{display:flex;align-items:flex-start;justify-content:center;color-scheme:${dark?'dark':'light'};background:radial-gradient(60% 50% at 50% 36%,color-mix(in oklab,${accent} ${dark?13:15}%,transparent),transparent),${bg};color:${fg};font:14px/1.5 -apple-system,BlinkMacSystemFont,"SF Pro Text","Helvetica Neue",sans-serif;-webkit-user-select:none;user-select:none;cursor:default;overflow-y:auto}
main{width:420px;max-width:100%;box-sizing:border-box;padding:max(24px,calc(46vh - 160px)) 32px 32px;text-align:center;animation:in .34s cubic-bezier(.2,.7,.2,1) both}@keyframes in{from{opacity:0;transform:translateY(6px)}}
.art{position:relative;width:148px;height:112px;margin:0 auto 14px}.art img{position:absolute;left:0;top:-16px;width:148px;height:148px}
h1{font-size:21px;font-weight:620;letter-spacing:-.015em;margin:0 0 6px}p{margin:0;color:${muted}}.host{margin-bottom:3px;color:${fg};font-weight:550;word-break:break-all;-webkit-user-select:text;user-select:text}
#prism-leave{margin-top:22px;height:34px;padding:0 18px;border:0;border-radius:17px;font:600 13px/1 -apple-system,BlinkMacSystemFont,"SF Pro Text",sans-serif;background:${fg};color:${bg};transition:transform .39s cubic-bezier(.2,.9,.3,1.2)}#prism-leave:active{transform:scale(.95);transition-duration:0s}
.quiet{display:block;margin:14px auto 0;padding:2px 6px;border:0;border-radius:6px;background:none;color:${muted};font:12px/1.4 -apple-system,BlinkMacSystemFont,"SF Pro Text",sans-serif}.quiet:hover{color:${fg}}button:focus-visible{outline:2px solid ${accent};outline-offset:3px}
.more{opacity:0;visibility:hidden;transition:opacity .16s ease,visibility 0s .16s}.open .more{opacity:1;visibility:visible;transition:opacity .16s ease}
dl{width:356px;max-width:100%;box-sizing:border-box;margin:14px auto 0;padding:4px 14px;border-radius:12px;background:color-mix(in srgb,${fg} 5%,transparent);text-align:left;font-size:12px}
dl div{display:flex;gap:14px;min-height:30px;align-items:baseline;padding:6px 0;box-sizing:border-box}dl div+div{border-top:1px solid color-mix(in srgb,${fg} 7%,transparent)}dt{flex:0 0 84px;color:${muted}}dd{margin:0;min-width:0;flex:1;color:${fg};word-break:break-word;-webkit-user-select:text;user-select:text}
dd.mono{font:11px/1.5 ui-monospace,"SF Mono",Menlo,monospace}#prism-proceed{margin-top:16px;text-decoration:underline;text-underline-offset:2px}.note{margin-top:4px;font-size:11px;opacity:.85}.none{margin-top:16px;font-size:12px}
@media(prefers-reduced-motion:reduce){main{animation:none}.more,#prism-leave{transition:none}}</style></head>
<body><main><div class="art"><img alt="" src="${picture(`prism-glass-unlit${k}-256.png`)}"></div><h1>${esc(say('This connection isn’t private',lang))}</h1><p class="host">${esc(host)}</p><p>${esc(certLine(info,lang))}</p><button id="prism-leave" type="button">${esc(say(leave==='close'?'Close':leave==='again'?'Try Again':'Go Back',lang))}</button><button id="prism-details" class="quiet" type="button" aria-expanded="false" aria-controls="prism-more" data-show="${esc(say('Details',lang))}" data-hide="${esc(say('Hide details',lang))}">${esc(say('Details',lang))}</button><div id="prism-more" class="more"><dl>${rows.map(([name,value,cls])=>`<div><dt>${esc(say(name,lang))}</dt><dd${cls?` class="${cls}"`:''}>${esc(value)}</dd></div>`).join('')}</dl>${proceed?`<button id="prism-proceed" class="quiet" type="button">${esc(say('Visit this site anyway',lang))}</button><p class="note">${esc(say('Prism remembers this until you quit.',lang))}</p>`:`<p class="none">${esc(say('This site can’t be opened without a valid certificate.',lang))}</p>`}</div></main></body>`;
}
// Fills the failed document and resolves with what the person chose: 'leave' or 'proceed'. Only Prism hears the
// answer; the site's own scripts are not running in this document.
function certificateScript(options){return `new Promise(done=>{document.documentElement.innerHTML=${JSON.stringify(renderCertificate(options))};const main=document.querySelector('main'),details=document.getElementById('prism-details'),more=document.getElementById('prism-more');
for(const el of more.querySelectorAll('button'))el.tabIndex=-1;
details.onclick=()=>{const open=main.classList.toggle('open');details.textContent=open?details.dataset.hide:details.dataset.show;details.setAttribute('aria-expanded',String(open));for(const el of more.querySelectorAll('button'))el.tabIndex=open?0:-1;};
document.getElementById('prism-leave').onclick=()=>done('leave');const go=document.getElementById('prism-proceed');if(go)go.onclick=()=>done('proceed');})`;}
module.exports={render,script,reason,quiet,renderCertificate,certificateScript,certLine};
