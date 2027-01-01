// Settings search knows what people call things, not only what Prism calls them (proposal 9). Each entry ties rows or a
// whole pane to other names for them: everyday words, what other browsers say, and names these rows had before. They are
// only searched, never shown. A word counts when it starts like what was typed, so "kısa" finds "kısayol". Prism's own
// names get a few plain words beside them (gloss), only in Settings → Keyboard and in the results found there.
(function(root){
 const row=key=>`[data-setting=${key}]`,key=id=>`.shortcut-key[data-id=${id}]`;
 // [where, other names]. where: a selector inside the row, or 'pane:<id>' for the pane itself.
 const WORDS=[
  ['#blocker-enabled','reklam engelleyici, reklam engelleme, izleyici engelleme, ad blocker, adblock, ad block, ublock, tracker blocker, bloqueador de anuncios, bloqueador de anúncios, bloqueur de publicités, adblocker, блокувальник реклами'],
  ['#privacy-everywhere','gizlilik, iz bırakma, geçmiş tutma, gizli mod, gizli sekme, private protections everywhere, özel korumalar her yerde, incognito, private browsing, do not track, fingerprint, parmak izi, incógnito, anónimo, navegación privada, navegação privada, navigation privée, анонімний режим'],
  [row('privatePasswords'),'gizli sekme, incognito, private browsing, incógnito, navigation privée, анонімний режим'],
  ['pane:private','vpn, proxy, vekil sunucu, sansür, engelli site, zapret, dpi, incognito, gizli sekme, gizli mod, private browsing, private window, incógnito, navigation privée, анонімний режим'],
  ['pane:keyboard','kısayol, klavye kısayolu, kısayol tuşu, shortcut, keyboard shortcuts, hotkey, key binding, atajos de teclado, atalhos de teclado, raccourcis clavier, гарячі клавіші'],
  [key('beam'),'komut çubuğu, komut paleti, hızlı arama, command bar, command palette, quick open, spotlight, omnibox, barra de comandos, paleta de comandos, barre de commandes, палітра команд'],
  [key('lens-anywhere'),'peek, mini window, little arc, küçük pencere, göz at'],
  [row('linksInLens'),'peek, göz at, link preview, bağlantı önizleme, quick look, vista previa, pré-visualização, aperçu, попередній перегляд'],
  [row('forceClickLens'),'peek, göz at, link preview, bağlantı önizleme, quick look, 3d touch'],
  [row('theme'),'karanlık mod, koyu mod, gece modu, koyu tema, aydınlık mod, açık tema, dark mode, night mode, light mode, dark theme, modo oscuro, modo escuro, mode sombre, темний режим, нічний режим'],
  ['pane:permissions','bildirim, bildirimler, kamera izni, mikrofon izni, konum izni, site izni, notifications, push, camera, microphone, location, notificaciones, notificações, сповіщення'],
  [row('favoriteStyle'),'ana sayfa, giriş sayfası, açılış sayfası, başlangıç sayfası, yeni sekme sayfası, homepage, home page, start page, new tab page, speed dial, página de inicio, página inicial, page d’accueil, домашня сторінка'],
  [row('language'),'dil, türkçe, ingilizce, language, idioma, langue, мова'],
  [row('searchEngine'),'google, duckduckgo, bing, yandex, varsayılan arama, default search'],
  [row('simpleAddress'),'sade adresler, simple addresses, tam adres, url, full url, adres çubuğu'],
  ['.default-browser-row','varsayılan tarayıcı, ana tarayıcı, default browser, navegador predeterminado, navegador padrão, navigateur par défaut, типовий браузер'],
  ['#lean-memory','hafif bellek modu, lean memory mode, ram, bellek tasarrufu, hafıza, memory saver, yavaş, slow, memoria, memória, mémoire, пам’ять'],
  ['.memory-budget','ram, bellek tasarrufu, hafıza, memory saver'],
  [row('hardwareAcceleration'),'gpu, ekran kartı, donanım, graphics, hardware acceleration'],
  ['pane:performance','ram, hafıza, bellek, hız, yavaş, memory, speed, slow, görev yöneticisi, task manager'],
  [row('haptics'),'trackpad tıkları, trackpad ticks, titreşim, haptik, haptic, vibration, vibración, vibração, retour haptique, вібрація'],
  [row('tickSound'),'ses, tık sesi, sound effects, click sound, sonido, som, son, звук'],
  ['#spectrum-insights','spectrum günümü adlandırsın, name my day, screen time, ekran süresi'],
  [row('textScale'),'yazı boyutu, yazı tipi boyutu, büyük yazı, font size, text size, tamaño del texto, tamanho do texto, taille du texte, розмір тексту'],
  [row('pageZoom'),'yakınlaştırma, büyütme, zoom'],
  [row('reduceMotion'),'animasyon, hareket, animations, motion'],
  ['pane:passwords','şifre, şifreler, parola, password manager, parola yöneticisi, contraseñas, senhas, mots de passe, паролі'],
  ['pane:autofill','kredi kartı, otomatik doldurma, adres doldurma, credit card, form fill'],
  ['pane:extensions','eklenti, eklentiler, uzantı, addon, add-on, plugin, chrome web store, complemento, extensión, extensão, розширення'],
  ['pane:history','geçmişi sil, geçmişi temizle, önbellek temizle, çerezleri sil, clear history, clear cache, clear cookies'],
  ['pane:bookmarks','yer imi, yer imleri, sık kullanılanlar, favori, bookmark, bookmarks, favorites, marcadores, favoris, закладки'],
  ['pane:downloads','indirme, indirilenler, indirme klasörü, download folder, descargas, transferências, téléchargements, завантаження'],
  ['pane:updates','güncelleme, sürüm, version, update, actualización, atualização, mise à jour, оновлення'],
  ['pane:ai','yapay zeka, yapay zekâ, chatgpt, claude, asistan, ai, assistant, inteligencia artificial, inteligência artificial, intelligence artificielle, штучний інтелект'],
  ['pane:imports','chrome, arc, safari, firefox, içe aktar, taşı, import, switch browser, importar, importer, імпорт']];
 // Prism's own names, said plainly. By command id; shortcuts-ui.js puts the words after the name.
 const GLOSS={beam:'search and commands','lens-anywhere':'a small page',board:'pictures and ideas','clear-view':'only the page',focus:'a quiet timer',tidy:'puts old tabs away'};
 const fold=text=>String(text||'').replace(/[İI]/g,'i').replace(/ı/g,'i').toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 const split=text=>fold(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
 // Short words match only where a word starts ("ram" is not in "araması"); longer ones also inside a word, as before.
 const has=(text,token)=>token.length>3?fold(text).includes(token):split(text).some(w=>w.startsWith(token));
 const names=WORDS.map(([at,words])=>({at,names:words.split(',').map(split)}));
 // Whether what was typed is one of the other names: every typed word starts a word of the same name.
 const known=(list,tokens)=>tokens.length>0&&list.some(name=>tokens.every(k=>name.some(w=>w.startsWith(k))));
 const pane=(id,tokens)=>names.some(n=>n.at==='pane:'+id&&known(n.names,tokens));
 const target=(el,tokens)=>names.some(n=>!n.at.startsWith('pane:')&&known(n.names,tokens)&&(el.matches(n.at)||!!el.querySelector(n.at)));
 const api={WORDS,GLOSS,fold,split,has,known,pane,target,places:tokens=>names.filter(n=>known(n.names,tokens)).map(n=>n.at)};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PrismSettingsWords=api;
})(typeof window!=='undefined'?window:globalThis);
