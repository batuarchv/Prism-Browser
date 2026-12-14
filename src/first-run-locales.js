// First-run strings (0.64). Kept in their own file so the welcome screens can change without touching locales.js;
// they only fill in keys the main catalog doesn't already have.
(function(){const add={
"Welcome to Prism.": {
"tr": "Prism’e hoş geldin.",
"es": "Te damos la bienvenida a Prism.",
"pt": "Boas-vindas ao Prism.",
"fr": "Bienvenue dans Prism.",
"uk": "Вітаємо в Prism."
},
"A calm, private browser. Setting up takes about a minute.": {
"tr": "Sakin ve gizli bir tarayıcı. Kurulum yaklaşık bir dakika sürer.",
"es": "Un navegador tranquilo y privado. Configurarlo lleva un minuto.",
"pt": "Um navegador calmo e privado. A configuração leva cerca de um minuto.",
"fr": "Un navigateur calme et privé. La configuration prend environ une minute.",
"uk": "Спокійний і приватний браузер. Налаштування займе близько хвилини."
},
"Get Started": {
"tr": "Başla",
"es": "Empezar",
"pt": "Começar",
"fr": "Commencer",
"uk": "Почати"
},
"Bring your things": {
"tr": "Eşyalarını getir",
"es": "Trae tus cosas",
"pt": "Traga suas coisas",
"fr": "Apportez vos affaires",
"uk": "Перенесіть свої дані"
},
"Bookmarks, passwords and history come over in one click. Nothing changes in the other browser.": {
"tr": "Yer imleri, parolalar ve geçmiş tek tıkla gelir. Diğer tarayıcıda hiçbir şey değişmez.",
"es": "Marcadores, contraseñas e historial llegan con un clic. Nada cambia en el otro navegador.",
"pt": "Favoritos, senhas e histórico chegam com um clique. Nada muda no outro navegador.",
"fr": "Signets, mots de passe et historique arrivent en un clic. Rien ne change dans l’autre navigateur.",
"uk": "Закладки, паролі та історія переносяться одним натиском. В іншому браузері нічого не зміниться."
},
"Password import progress": {
"tr": "Parola aktarma ilerlemesi",
"es": "Progreso de importación de contraseñas",
"pt": "Progresso da importação de senhas",
"fr": "Progression de l’importation des mots de passe",
"uk": "Перебіг імпорту паролів"
},
"Apple Passwords…": {
"tr": "Apple Parolalar…",
"es": "Contraseñas de Apple…",
"pt": "Senhas da Apple…",
"fr": "Mots de passe Apple…",
"uk": "Паролі Apple…"
},
"Password file…": {
"tr": "Parola dosyası…",
"es": "Archivo de contraseñas…",
"pt": "Arquivo de senhas…",
"fr": "Fichier de mots de passe…",
"uk": "Файл паролів…"
},
"Passwords from somewhere else?": {
"tr": "Parolaların başka bir yerde mi?",
"es": "¿Contraseñas en otro sitio?",
"pt": "Senhas em outro lugar?",
"fr": "Des mots de passe ailleurs ?",
"uk": "Паролі в іншому місці?"
},
"Brought Over": {
"tr": "Getirildi",
"es": "Traído",
"pt": "Trazido",
"fr": "Importé",
"uk": "Перенесено"
},
"Bring Everything": {
"tr": "Hepsini Getir",
"es": "Traer todo",
"pt": "Trazer tudo",
"fr": "Tout importer",
"uk": "Перенести все"
},
"Moving from Arc?": {
"tr": "Arc’tan mı geliyorsun?",
"es": "¿Vienes de Arc?",
"pt": "Vindo do Arc?",
"fr": "Vous quittez Arc ?",
"uk": "Переходите з Arc?"
},
"Arc no longer works, but your things are still on this Mac. Bring them over.": {
"tr": "Arc artık çalışmıyor ama verilerin hâlâ bu Mac’te. Onları buraya getir.",
"es": "Arc ya no funciona, pero tus cosas siguen en este Mac. Tráelas.",
"pt": "O Arc não funciona mais, mas suas coisas continuam neste Mac. Traga-as.",
"fr": "Arc ne fonctionne plus, mais vos affaires sont encore sur ce Mac. Importez-les.",
"uk": "Arc більше не працює, але ваші дані досі на цьому Mac. Перенесіть їх."
},
"Arc stops working on December 22. Bring your bookmarks, passwords and history over now.": {
"tr": "Arc 22 Aralık’ta çalışmayı bırakıyor. Yer imlerini, parolalarını ve geçmişini şimdi getir.",
"es": "Arc deja de funcionar el 22 de diciembre. Trae ahora tus marcadores, contraseñas e historial.",
"pt": "O Arc para de funcionar em 22 de dezembro. Traga agora seus favoritos, senhas e histórico.",
"fr": "Arc cessera de fonctionner le 22 décembre. Importez dès maintenant vos signets, mots de passe et historique.",
"uk": "Arc припиняє роботу 22 грудня. Перенесіть закладки, паролі та історію зараз."
},
"Importing…": {
"tr": "Aktarılıyor…",
"es": "Importando…",
"pt": "Importando…",
"fr": "Importation…",
"uk": "Імпорт…"
},
"Done. After setup, Prism shows where each Arc feature lives.": {
"tr": "Tamam. Kurulumdan sonra Prism, Arc’taki her özelliğin nerede olduğunu gösterir.",
"es": "Listo. Después, Prism te muestra dónde está cada función de Arc.",
"pt": "Pronto. Depois, o Prism mostra onde fica cada recurso do Arc.",
"fr": "C’est fait. Ensuite, Prism vous montre où se trouve chaque fonction d’Arc.",
"uk": "Готово. Після налаштування Prism покаже, де шукати кожну функцію Arc."
},
"Make it yours": {
"tr": "Kendine göre yap",
"es": "Hazlo tuyo",
"pt": "Deixe do seu jeito",
"fr": "Faites-le vôtre",
"uk": "Зробіть його своїм"
},
"Pick a look. You can change it anytime in Settings.": {
"tr": "Bir görünüm seç. Ayarlar’dan istediğin zaman değiştirebilirsin.",
"es": "Elige un aspecto. Puedes cambiarlo cuando quieras en Ajustes.",
"pt": "Escolha um visual. Você pode mudar quando quiser em Ajustes.",
"fr": "Choisissez une apparence. Modifiable à tout moment dans Réglages.",
"uk": "Оберіть вигляд. Змінити його можна будь-коли в Параметрах."
},
"Appearance": {
"tr": "Görünüm",
"es": "Apariencia",
"pt": "Aparência",
"fr": "Apparence",
"uk": "Вигляд"
},
"Auto": {
"tr": "Otomatik",
"es": "Automático",
"pt": "Automático",
"fr": "Automatique",
"uk": "Авто"
},
"Light": {
"tr": "Açık",
"es": "Claro",
"pt": "Claro",
"fr": "Clair",
"uk": "Світлий"
},
"Dark": {
"tr": "Koyu",
"es": "Oscuro",
"pt": "Escuro",
"fr": "Sombre",
"uk": "Темний"
},
"Color": {
"tr": "Renk",
"es": "Color",
"pt": "Cor",
"fr": "Couleur",
"uk": "Колір"
},
"Pick your favorites": {
"tr": "Favorilerini seç",
"es": "Elige tus favoritos",
"pt": "Escolha seus favoritos",
"fr": "Choisissez vos favoris",
"uk": "Оберіть улюблені"
},
"They stay one click away at the top of the sidebar.": {
"tr": "Kenar çubuğunun en üstünde, bir tık uzağında dururlar.",
"es": "Quedan a un clic, arriba en la barra lateral.",
"pt": "Ficam a um clique, no topo da barra lateral.",
"fr": "Ils restent à un clic, en haut de la barre latérale.",
"uk": "Вони завжди під рукою вгорі бічної панелі."
},
"You’re all set": {
"tr": "Her şey hazır",
"es": "Todo listo",
"pt": "Tudo pronto",
"fr": "Tout est prêt",
"uk": "Усе готово"
},
"Prism is ready. A few things already work for you.": {
"tr": "Prism hazır. Bazı şeyler şimdiden senin için çalışıyor.",
"es": "Prism está listo. Algunas cosas ya trabajan para ti.",
"pt": "O Prism está pronto. Algumas coisas já trabalham para você.",
"fr": "Prism est prêt. Certaines choses travaillent déjà pour vous.",
"uk": "Prism готовий. Дещо вже працює для вас."
},
"Start Browsing": {
"tr": "Gezinmeye Başla",
"es": "Empezar a navegar",
"pt": "Começar a navegar",
"fr": "Commencer à naviguer",
"uk": "Почати перегляд"
},
"Make Default": {
"tr": "Varsayılan Yap",
"es": "Hacer predeterminado",
"pt": "Tornar padrão",
"fr": "Définir par défaut",
"uk": "Зробити основним"
},
"Default": {
"tr": "Varsayılan",
"es": "Predeterminado",
"pt": "Padrão",
"fr": "Par défaut",
"uk": "Основний"
},
"Ads and trackers are blocked": {
"tr": "Reklamlar ve izleyiciler engellenir",
"es": "Anuncios y rastreadores bloqueados",
"pt": "Anúncios e rastreadores bloqueados",
"fr": "Publicités et traqueurs bloqués",
"uk": "Рекламу й трекери заблоковано"
},
"Prism Shield works on every site. The lock icon in the address bar turns it off for one site.": {
"tr": "Prism Shield her sitede çalışır. Adres çubuğundaki kilit simgesi onu tek bir site için kapatır.",
"es": "Prism Shield funciona en todos los sitios. El candado de la barra de direcciones lo desactiva para un sitio.",
"pt": "O Prism Shield funciona em todos os sites. O cadeado na barra de endereço o desativa para um site.",
"fr": "Prism Shield fonctionne sur tous les sites. Le cadenas de la barre d’adresse le désactive pour un site.",
"uk": "Prism Shield працює на всіх сайтах. Замок в адресному рядку вимикає його для одного сайту."
},
"Your passwords stay on this Mac": {
"tr": "Parolaların bu Mac’te kalır",
"es": "Tus contraseñas se quedan en este Mac",
"pt": "Suas senhas ficam neste Mac",
"fr": "Vos mots de passe restent sur ce Mac",
"uk": "Ваші паролі залишаються на цьому Mac"
},
"Encrypted, and filled in only when you choose.": {
"tr": "Şifrelenir ve yalnızca sen seçtiğinde doldurulur.",
"es": "Cifradas, y se rellenan solo cuando tú eliges.",
"pt": "Criptografadas e preenchidas só quando você escolhe.",
"fr": "Chiffrés, et remplis seulement quand vous le décidez.",
"uk": "Зашифровані й заповнюються лише за вашим вибором."
},
"Tabs rest when you’re away": {
"tr": "Sen yokken sekmeler dinlenir",
"es": "Las pestañas descansan cuando no estás",
"pt": "As abas descansam quando você sai",
"fr": "Les onglets se reposent en votre absence",
"uk": "Вкладки відпочивають, коли вас немає"
},
"Idle tabs sleep to save memory and battery. Choose one to wake it.": {
"tr": "Boştaki sekmeler bellek ve pil için uyur. Uyandırmak için birini seç.",
"es": "Las pestañas inactivas duermen para ahorrar memoria y batería. Elige una para despertarla.",
"pt": "Abas inativas dormem para poupar memória e bateria. Escolha uma para acordá-la.",
"fr": "Les onglets inactifs dorment pour économiser mémoire et batterie. Choisissez-en un pour le réveiller.",
"uk": "Неактивні вкладки сплять, щоб заощадити пам’ять і батарею. Оберіть вкладку, щоб її розбудити."
},
"Open links from other apps in Prism": {
"tr": "Diğer uygulamalardaki bağlantıları Prism’de aç",
"es": "Abre en Prism los enlaces de otras apps",
"pt": "Abra no Prism os links de outros apps",
"fr": "Ouvrir dans Prism les liens des autres apps",
"uk": "Відкривайте посилання з інших програм у Prism"
},
"Make Prism your default browser. macOS asks you to confirm.": {
"tr": "Prism’i varsayılan tarayıcın yap. macOS onaylamanı ister.",
"es": "Haz de Prism tu navegador predeterminado. macOS te pedirá confirmarlo.",
"pt": "Torne o Prism seu navegador padrão. O macOS pede confirmação.",
"fr": "Faites de Prism votre navigateur par défaut. macOS vous demande de confirmer.",
"uk": "Зробіть Prism основним браузером. macOS попросить підтвердити."
},
"Prism is your default browser.": {
"tr": "Prism varsayılan tarayıcın.",
"es": "Prism es tu navegador predeterminado.",
"pt": "O Prism é seu navegador padrão.",
"fr": "Prism est votre navigateur par défaut.",
"uk": "Prism — ваш основний браузер."
},
"Move Prism to Applications to make it your default.": {
"tr": "Varsayılan yapmak için Prism’i Uygulamalar klasörüne taşı.",
"es": "Mueve Prism a Aplicaciones para hacerlo predeterminado.",
"pt": "Mova o Prism para Aplicativos para torná-lo padrão.",
"fr": "Placez Prism dans Applications pour le définir par défaut.",
"uk": "Перемістіть Prism у Програми, щоб зробити його основним."
},
"Check System Settings to finish.": {
"tr": "Bitirmek için Sistem Ayarları’na bak.",
"es": "Revisa Ajustes del Sistema para terminar.",
"pt": "Confira os Ajustes do Sistema para concluir.",
"fr": "Terminez dans Réglages Système.",
"uk": "Завершіть у Системних параметрах."
},
"Continue": {
"tr": "Devam",
"es": "Continuar",
"pt": "Continuar",
"fr": "Continuer",
"uk": "Продовжити"
},
"Back": {
"tr": "Geri",
"es": "Atrás",
"pt": "Voltar",
"fr": "Retour",
"uk": "Назад"
},
"Set Up Later": {
"tr": "Sonra Kur",
"es": "Configurar más tarde",
"pt": "Configurar depois",
"fr": "Configurer plus tard",
"uk": "Налаштувати пізніше"
},
"Show Me Around": {
"tr": "Etrafı Göster",
"es": "Enséñame",
"pt": "Mostrar como funciona",
"fr": "Faire le tour",
"uk": "Показати все"
},
"Add 1 Favorite": {
"tr": "1 Favori Ekle",
"es": "Añadir 1 favorito",
"pt": "Adicionar 1 favorito",
"fr": "Ajouter 1 favori",
"uk": "Додати 1 улюблений"
},
"Add {n} Favorites": {
"tr": "{n} Favori Ekle",
"es": "Añadir {n} favoritos",
"pt": "Adicionar {n} favoritos",
"fr": "Ajouter {n} favoris",
"uk": "Додати улюблені: {n}"
},
"Language": {
"tr": "Dil",
"es": "Idioma",
"pt": "Idioma",
"fr": "Langue",
"uk": "Мова"
}
};const catalog=globalThis.PrismLanguages?.catalog;if(!catalog)return;for(const [key,value] of Object.entries(add))if(!catalog[key])catalog[key]=value;})();
