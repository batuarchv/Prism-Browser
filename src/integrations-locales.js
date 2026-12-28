// iCloud and iPhone sync, Handoff and password app strings (0.1 Beta, src/integrations-ui.js). Kept in their own file like
// first-run-locales.js; they only fill in keys the main catalog doesn't already have.
(function(){const add={
"iPhone": {
"tr": "iPhone",
"es": "iPhone",
"pt": "iPhone",
"fr": "iPhone",
"uk": "iPhone"
},
"Connect iPhone": {
"tr": "iPhone’u Bağla",
"es": "Conectar iPhone",
"pt": "Ligar iPhone",
"fr": "Connecter l’iPhone",
"uk": "Під’єднати iPhone"
},
"Show Code": {
"tr": "Kodu Göster",
"es": "Mostrar código",
"pt": "Mostrar código",
"fr": "Afficher le code",
"uk": "Показати код"
},
"Hide Code": {
"tr": "Kodu Gizle",
"es": "Ocultar código",
"pt": "Ocultar código",
"fr": "Masquer le code",
"uk": "Сховати код"
},
"Disconnect": {
"tr": "Bağlantıyı Kes",
"es": "Desconectar",
"pt": "Desligar",
"fr": "Déconnecter",
"uk": "Від’єднати"
},
"Code for the iPhone’s camera": {
"tr": "iPhone’un kamerası için kod",
"es": "Código para la cámara del iPhone",
"pt": "Código para a câmara do iPhone",
"fr": "Code pour l’appareil photo de l’iPhone",
"uk": "Код для камери iPhone"
},
"Point your iPhone’s camera at the code and open it in Prism. Both need to be on the same Wi-Fi.": {
"tr": "iPhone’unun kamerasını koda tut ve Prism’de aç. İkisi de aynı Wi-Fi’da olmalı.",
"es": "Apunta la cámara del iPhone al código y ábrelo en Prism. Ambos deben estar en la misma red Wi-Fi.",
"pt": "Aponta a câmara do iPhone para o código e abre-o no Prism. Ambos têm de estar na mesma rede Wi-Fi.",
"fr": "Pointez l’appareil photo de l’iPhone vers le code et ouvrez-le dans Prism. Les deux doivent être sur le même réseau Wi-Fi.",
"uk": "Наведіть камеру iPhone на код і відкрийте його в Prism. Обидва пристрої мають бути в одній мережі Wi-Fi."
},
"Bookmarks, tabs, history, Reading List, notes, boards and Spectrum sync by themselves while both are on the same Wi-Fi, encrypted and with no server. On the iPhone you choose what syncs, passwords too. Private never does.": {
"tr": "İkisi de aynı Wi-Fi’dayken yer işaretleri, sekmeler, geçmiş, Okuma Listesi, notlar, panolar ve Spectrum kendiliğinden eşitlenir; şifreli gider, arada sunucu yoktur. Neyin eşitleneceğini iPhone’da seçersin, parolalar dahil. Gizli sekmeler hiç gitmez.",
"es": "Los marcadores, las pestañas, el historial, la lista de lectura, las notas, los tableros y Spectrum se sincronizan solos mientras ambos estén en la misma red Wi-Fi, cifrados y sin servidor. En el iPhone eliges qué se sincroniza, también las contraseñas. Lo privado nunca.",
"pt": "Os favoritos, separadores, histórico, lista de leitura, notas, quadros e Spectrum sincronizam sozinhos enquanto ambos estiverem na mesma rede Wi-Fi, cifrados e sem servidor. No iPhone escolhe o que sincroniza, incluindo as palavras-passe. O Privado nunca.",
"fr": "Favoris, onglets, historique, liste de lecture, notes, tableaux et Spectrum se synchronisent tout seuls quand les deux sont sur le même réseau Wi-Fi, chiffrés et sans serveur. Sur l’iPhone, vous choisissez ce qui se synchronise, mots de passe compris. La navigation privée, jamais.",
"uk": "Закладки, вкладки, історія, список читання, нотатки, дошки та Spectrum синхронізуються самі, коли обидва пристрої в одній мережі Wi-Fi: зашифровано й без сервера. На iPhone ви обираєте, що синхронізувати, зокрема паролі. Приватне — ніколи."
},
"Passwords too": {
"tr": "Parolalar da",
"es": "También contraseñas",
"pt": "Palavras-passe também",
"fr": "Mots de passe aussi",
"uk": "Паролі теж"
},
"Not synced yet": {
"tr": "Henüz eşitlenmedi",
"es": "Aún no sincronizado",
"pt": "Ainda não sincronizado",
"fr": "Pas encore synchronisé",
"uk": "Ще не синхронізовано"
},
"Synced just now": {
"tr": "Az önce eşitlendi",
"es": "Sincronizado ahora mismo",
"pt": "Sincronizado agora mesmo",
"fr": "Synchronisé à l’instant",
"uk": "Щойно синхронізовано"
},
"Synced {n} min ago": {
"tr": "{n} dk önce eşitlendi",
"es": "Sincronizado hace {n} min",
"pt": "Sincronizado há {n} min",
"fr": "Synchronisé il y a {n} min",
"uk": "Синхронізовано {n} хв тому"
},
"Sync with iCloud": {
"tr": "iCloud ile eşitle",
"es": "Sincronizar con iCloud",
"pt": "Sincronizar com o iCloud",
"fr": "Synchroniser avec iCloud",
"uk": "Синхронізувати з iCloud"
},
"Bookmarks, folders and open tabs on your other Macs, through iCloud Drive. Saved passwords join once Prism is signed by Apple.": {
"tr": "Yer imleri, klasörler ve açık sekmeler iCloud Drive üzerinden diğer Mac’lerinde. Kayıtlı şifreler Prism Apple tarafından imzalanınca eklenecek.",
"es": "Marcadores, carpetas y pestañas abiertas en tus otros Mac, a través de iCloud Drive. Las contraseñas guardadas se añadirán cuando Apple firme Prism.",
"pt": "Marcadores, pastas e separadores abertos nos seus outros Mac, através do iCloud Drive. As palavras-passe guardadas juntam-se quando o Prism for assinado pela Apple.",
"fr": "Signets, dossiers et onglets ouverts sur vos autres Mac, via iCloud Drive. Les mots de passe enregistrés suivront quand Prism sera signé par Apple.",
"uk": "Закладки, папки й відкриті вкладки на інших ваших Mac через iCloud Drive. Збережені паролі додадуться, коли Prism підпише Apple."
},
"Bookmarks and folders": {
"tr": "Yer imleri ve klasörler",
"es": "Marcadores y carpetas",
"pt": "Marcadores e pastas",
"fr": "Signets et dossiers",
"uk": "Закладки й папки"
},
"Open tabs": {
"tr": "Açık sekmeler",
"es": "Pestañas abiertas",
"pt": "Separadores abertos",
"fr": "Onglets ouverts",
"uk": "Відкриті вкладки"
},
"Tabs open on your other Macs appear in Beam.": {
"tr": "Diğer Mac’lerinde açık sekmeler Işın’da görünür.",
"es": "Las pestañas abiertas en tus otros Mac aparecen en Beam.",
"pt": "Os separadores abertos nos seus outros Mac aparecem no Beam.",
"fr": "Les onglets ouverts sur vos autres Mac apparaissent dans Beam.",
"uk": "Вкладки, відкриті на інших ваших Mac, з’являються в Beam."
},
"Sync Now": {
"tr": "Şimdi Eşitle",
"es": "Sincronizar ahora",
"pt": "Sincronizar agora",
"fr": "Synchroniser maintenant",
"uk": "Синхронізувати зараз"
},
"Stop Syncing This Mac": {
"tr": "Bu Mac’te Eşitlemeyi Durdur",
"es": "Dejar de sincronizar este Mac",
"pt": "Parar de sincronizar este Mac",
"fr": "Arrêter la synchronisation de ce Mac",
"uk": "Припинити синхронізацію цього Mac"
},
"Status": {
"tr": "Durum",
"es": "Estado",
"pt": "Estado",
"fr": "État",
"uk": "Стан"
},
"Turn on iCloud Drive in System Settings → Apple Account → iCloud to sync.": {
"tr": "Eşitlemek için Sistem Ayarları → Apple Hesabı → iCloud’da iCloud Drive’ı aç.",
"es": "Activa iCloud Drive en Ajustes del Sistema → Cuenta de Apple → iCloud para sincronizar.",
"pt": "Ative o iCloud Drive em Definições do Sistema → Conta Apple → iCloud para sincronizar.",
"fr": "Activez iCloud Drive dans Réglages Système → Compte Apple → iCloud pour synchroniser.",
"uk": "Увімкніть iCloud Drive у Системних параметрах → Обліковий запис Apple → iCloud, щоб синхронізувати."
},
"Handoff": {
"tr": "Handoff",
"es": "Handoff",
"pt": "Handoff",
"fr": "Handoff",
"uk": "Handoff"
},
"Continue the page you’re on in Safari on your iPhone, iPad or other Mac.": {
"tr": "Baktığın sayfaya iPhone’unda, iPad’inde ya da diğer Mac’inde Safari’de devam et.",
"es": "Continúa la página que estás viendo en Safari en tu iPhone, iPad u otro Mac.",
"pt": "Continue a página que está a ver no Safari do seu iPhone, iPad ou outro Mac.",
"fr": "Reprenez la page affichée dans Safari sur votre iPhone, iPad ou autre Mac.",
"uk": "Продовжуйте поточну сторінку в Safari на iPhone, iPad або іншому Mac."
},
"iCloud": {
"tr": "iCloud",
"es": "iCloud",
"pt": "iCloud",
"fr": "iCloud",
"uk": "iCloud"
},
"Password apps": {
"tr": "Şifre uygulamaları",
"es": "Apps de contraseñas",
"pt": "Apps de palavras-passe",
"fr": "Apps de mots de passe",
"uk": "Застосунки паролів"
},
"Let the 1Password or Bitwarden extension in Prism unlock with its desktop app.": {
"tr": "Prism’deki 1Password ya da Bitwarden uzantısı masaüstü uygulamasıyla kilit açsın.",
"es": "Deja que la extensión de 1Password o Bitwarden en Prism se desbloquee con su app de escritorio.",
"pt": "Deixe a extensão do 1Password ou do Bitwarden no Prism desbloquear com a app de computador.",
"fr": "Laissez l’extension 1Password ou Bitwarden de Prism se déverrouiller avec son app de bureau.",
"uk": "Дозвольте розширенню 1Password або Bitwarden у Prism розблоковуватися через настільний застосунок."
},
"Turn on browser integration in the app first.": {
"tr": "Önce uygulamada tarayıcı entegrasyonunu aç.",
"es": "Primero activa la integración con el navegador en la app.",
"pt": "Primeiro ative a integração com o navegador na app.",
"fr": "Activez d’abord l’intégration au navigateur dans l’app.",
"uk": "Спершу увімкніть інтеграцію з браузером у застосунку."
},
"Add the app’s extension to Prism.": {
"tr": "Uygulamanın uzantısını Prism’e ekle.",
"es": "Añade la extensión de la app a Prism.",
"pt": "Adicione a extensão da app ao Prism.",
"fr": "Ajoutez l’extension de l’app à Prism.",
"uk": "Додайте розширення застосунку до Prism."
},
"Ready to link.": {
"tr": "Bağlanmaya hazır.",
"es": "Listo para vincular.",
"pt": "Pronto para ligar.",
"fr": "Prêt à associer.",
"uk": "Готово до під’єднання."
},
"Works with a signed Prism only.": {
"tr": "Yalnızca imzalı Prism ile çalışır.",
"es": "Solo funciona con un Prism firmado.",
"pt": "Só funciona com um Prism assinado.",
"fr": "Fonctionne uniquement avec un Prism signé.",
"uk": "Працює лише з підписаним Prism."
},
"Linked to Prism.": {
"tr": "Prism’e bağlandı.",
"es": "Vinculado a Prism.",
"pt": "Ligado ao Prism.",
"fr": "Associé à Prism.",
"uk": "Під’єднано до Prism."
},
"Connected.": {
"tr": "Bağlı.",
"es": "Conectado.",
"pt": "Ligado.",
"fr": "Connecté.",
"uk": "Під’єднано."
},
"Unlink": {
"tr": "Bağlantıyı Kaldır",
"es": "Desvincular",
"pt": "Desligar",
"fr": "Dissocier",
"uk": "Від’єднати"
},
"Link": {
"tr": "Bağla",
"es": "Vincular",
"pt": "Ligar",
"fr": "Associer",
"uk": "Під’єднати"
},
"Get Extension": {
"tr": "Uzantıyı Al",
"es": "Obtener extensión",
"pt": "Obter extensão",
"fr": "Obtenir l’extension",
"uk": "Отримати розширення"
},
"Check Again": {
"tr": "Tekrar Kontrol Et",
"es": "Comprobar de nuevo",
"pt": "Verificar novamente",
"fr": "Vérifier à nouveau",
"uk": "Перевірити знову"
},
"iCloud Drive could not be reached.": {
"tr": "iCloud Drive’a ulaşılamadı.",
"es": "No se ha podido acceder a iCloud Drive.",
"pt": "Não foi possível aceder ao iCloud Drive.",
"fr": "iCloud Drive est inaccessible.",
"uk": "Не вдалося під’єднатися до iCloud Drive."
}
};const catalog=globalThis.PrismLanguages?.catalog;if(!catalog)return;for(const [key,value] of Object.entries(add))if(!catalog[key])catalog[key]=value;})();
