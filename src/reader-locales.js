// Reader strings (0.63.1, the book in Lens). Kept in their own file so Reader can change without touching locales.js;
// they only fill in keys the main catalog doesn't already have.
(function(){const add={
"Original": {
"tr": "Orijinal",
"es": "Original",
"pt": "Original",
"fr": "Original",
"uk": "Оригінал"
},
"Paper": {
"tr": "Kâğıt",
"es": "Papel",
"pt": "Papel",
"fr": "Papier",
"uk": "Папір"
},
"Calm": {
"tr": "Sakin",
"es": "Calma",
"pt": "Calmo",
"fr": "Calme",
"uk": "Спокій"
},
"Focus": {
"tr": "Odak",
"es": "Enfoque",
"pt": "Foco",
"fr": "Concentration",
"uk": "Фокус"
},
"Bold": {
"tr": "Kalın",
"es": "Negrita",
"pt": "Negrito",
"fr": "Gras",
"uk": "Жирний"
},
"Quiet": {
"tr": "Sessiz",
"es": "Silencio",
"pt": "Silêncio",
"fr": "Discret",
"uk": "Тихий"
},
"Pages": {
"tr": "Sayfalar",
"es": "Páginas",
"pt": "Páginas",
"fr": "Pages",
"uk": "Сторінки"
},
"Scrolling": {
"tr": "Kaydırma",
"es": "Desplazamiento",
"pt": "Rolagem",
"fr": "Défilement",
"uk": "Прокручування"
},
"Summary": {
"tr": "Özet",
"es": "Resumen",
"pt": "Resumo",
"fr": "Résumé",
"uk": "Підсумок"
},
"Show original": {
"tr": "Orijinali göster",
"es": "Mostrar original",
"pt": "Mostrar original",
"fr": "Afficher l’original",
"uk": "Показати оригінал"
},
"Show tidied": {
"tr": "Düzenlenmişi göster",
"es": "Mostrar versión limpia",
"pt": "Mostrar versão limpa",
"fr": "Afficher la version épurée",
"uk": "Показати очищене"
},
"Tidied by Apple Intelligence": {
"tr": "Apple Intelligence ile düzenlendi",
"es": "Limpiado con Apple Intelligence",
"pt": "Limpo com Apple Intelligence",
"fr": "Épuré par Apple Intelligence",
"uk": "Очищено Apple Intelligence"
},
"Tidying with Apple Intelligence…": {
"tr": "Apple Intelligence ile düzenleniyor…",
"es": "Limpiando con Apple Intelligence…",
"pt": "Limpando com Apple Intelligence…",
"fr": "Épuration avec Apple Intelligence…",
"uk": "Очищення з Apple Intelligence…"
},
"Tidy with Apple Intelligence": {
"tr": "Apple Intelligence ile düzenle",
"es": "Limpiar con Apple Intelligence",
"pt": "Limpar com Apple Intelligence",
"fr": "Épurer avec Apple Intelligence",
"uk": "Очищати з Apple Intelligence"
},
"{n} pages left": {
"tr": "{n} sayfa kaldı",
"es": "Quedan {n} páginas",
"pt": "Faltam {n} páginas",
"fr": "{n} pages restantes",
"uk": "Залишилось сторінок: {n}"
},
"1 page left": {
"tr": "1 sayfa kaldı",
"es": "Queda 1 página",
"pt": "Falta 1 página",
"fr": "1 page restante",
"uk": "Залишилась 1 сторінка"
},
"Last page": {
"tr": "Son sayfa",
"es": "Última página",
"pt": "Última página",
"fr": "Dernière page",
"uk": "Остання сторінка"
},
"Layout": {
"tr": "Düzen",
"es": "Diseño",
"pt": "Layout",
"fr": "Disposition",
"uk": "Макет"
}
};const catalog=globalThis.PrismLanguages?.catalog;if(!catalog)return;for(const [key,value] of Object.entries(add))if(!catalog[key])catalog[key]=value;})();
