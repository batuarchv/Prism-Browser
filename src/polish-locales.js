// 0.1.1 strings for the polished start page, page sheets and messages. Like tools-locales.js it only fills in missing
// keys, in the window (after locales.js) and in main.cjs (required once).
(function(){const add={
"This page stopped":{"tr":"Bu sayfa durdu","es":"Esta página se detuvo","pt":"Esta página parou","fr":"Cette page s’est arrêtée","uk":"Ця сторінка зупинилася"},
"Pick up where you left off":{"tr":"Kaldığın yerden devam et","es":"Sigue donde lo dejaste","pt":"Continue de onde parou","fr":"Reprendre où vous en étiez","uk":"Продовжити з того місця"},
"Close this side":{"tr":"Bu tarafı kapat","es":"Cerrar este lado","pt":"Fechar este lado","fr":"Fermer ce côté","uk":"Закрити цей бік"},
"Try Again":{"tr":"Tekrar Dene","es":"Reintentar","pt":"Tentar novamente","fr":"Réessayer","uk":"Спробувати ще"}
};
const catalog=globalThis.PrismLanguages?.catalog||(typeof module!=='undefined'&&typeof require==='function'?require('./locales.js').catalog:null);if(!catalog)return;for(const [key,value] of Object.entries(add))if(!catalog[key])catalog[key]=value;
if(typeof module!=='undefined'&&module.exports)module.exports=add;})();
