// A page that can't be reached (0.1 Beta). Chromium leaves an empty error document behind a failed load, so a mistyped
// or offline address showed a white page and a raw "ERR_…" toast. Prism fills that document with a short, calm page in
// the person's language: what happened, the address, and Try Again (which reloads the same address).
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
function render({code,description,url,lang='en',dark=false}){
 let host=url;try{host=new URL(url).host||url;}catch{}
 const bg=dark?'#1c1c1e':'#f6f6f4',fg=dark?'#f2f2f2':'#1d1d1f',muted=dark?'#a1a1a6':'#6e6e73',btn=dark?'#f2f2f2':'#1d1d1f',btnFg=dark?'#1d1d1f':'#fff';
 return `<head><meta charset="utf-8"><title>${esc(host)}</title><style>html,body{height:100%;margin:0}body{display:flex;align-items:center;justify-content:center;background:${bg};color:${fg};font:15px/1.5 -apple-system,BlinkMacSystemFont,"SF Pro Text","Helvetica Neue",sans-serif}
main{max-width:440px;padding:32px;text-align:center}h1{font-size:22px;font-weight:600;margin:0 0 8px}p{margin:0 0 6px;color:${muted}}.host{color:${fg};font-weight:500;word-break:break-all}
button{margin-top:22px;border:0;border-radius:999px;padding:9px 20px;font:inherit;font-weight:500;background:${btn};color:${btnFg};cursor:pointer}small{display:block;margin-top:18px;color:${muted};font-size:12px}</style></head>
<body><main><h1>${esc(say('This site can’t be reached',lang))}</h1><p class="host">${esc(host)}</p><p>${esc(say(reason(code),lang))}</p><button id="prism-retry" type="button">${esc(say('Try Again',lang))}</button><small>${esc(description||'')}</small></main></body>`;
}
// The script that puts the page into the failed document; Try Again reloads the address that failed.
function script(options){return `(()=>{document.documentElement.innerHTML=${JSON.stringify(render(options))};document.getElementById('prism-retry').onclick=()=>location.replace(${JSON.stringify(options.url)});})()`;}
module.exports={render,script,reason,quiet};
