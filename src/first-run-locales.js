// First-run strings (0.64, the use picker added in 0.1 Beta). Kept in their own file so the welcome screens can change without touching locales.js;
// they only fill in keys the main catalog doesn't already have.
(function(){const add={
"A few basics": {
"tr": "Birkaç temel ayar",
"es": "Lo básico",
"pt": "O básico",
"fr": "L’essentiel",
"uk": "Основне"
},
"Search with": {
"tr": "Arama motoru",
"es": "Buscar con",
"pt": "Pesquisar com",
"fr": "Rechercher avec",
"uk": "Шукати через"
},
"Three things to try first.": {
"tr": "İlk denenecek üç şey.",
"es": "Tres cosas para probar primero.",
"pt": "Três coisas para experimentar primeiro.",
"fr": "Trois choses à essayer d’abord.",
"uk": "Три речі, які варто спробувати."
},
"What will you use Prism for?": {
"tr": "Prism’i ne için kullanacaksın?",
"es": "¿Para qué vas a usar Prism?",
"pt": "Para que você vai usar o Prism?",
"fr": "À quoi Prism va-t-il vous servir ?",
"uk": "Для чого вам Prism?"
},
"something else": {
"tr": "başka bir şey",
"es": "otra cosa",
"pt": "outra coisa",
"fr": "autre chose",
"uk": "щось інше"
},
"Something else": {
"tr": "Başka bir şey",
"es": "Otra cosa",
"pt": "Outra coisa",
"fr": "Autre chose",
"uk": "Щось інше"
},
"To try first": {
"tr": "İlk denenecekler",
"es": "Para probar primero",
"pt": "Para experimentar primeiro",
"fr": "À essayer d’abord",
"uk": "Спробуйте спершу"
},
"Set up by Apple Intelligence, on this Mac.": {
"tr": "Apple Intelligence bu Mac’te hazırladı.",
"es": "Configurado por Apple Intelligence, en este Mac.",
"pt": "Configurado pela Apple Intelligence, neste Mac.",
"fr": "Configuré par Apple Intelligence, sur ce Mac.",
"uk": "Налаштовано Apple Intelligence на цьому Mac."
},
"Apple Intelligence is setting Prism up…": {
"tr": "Apple Intelligence Prism’i hazırlıyor…",
"es": "Apple Intelligence está configurando Prism…",
"pt": "A Apple Intelligence está configurando o Prism…",
"fr": "Apple Intelligence configure Prism…",
"uk": "Apple Intelligence налаштовує Prism…"
},
"Setting Prism up…": {
"tr": "Prism hazırlanıyor…",
"es": "Configurando Prism…",
"pt": "Configurando o Prism…",
"fr": "Configuration de Prism…",
"uk": "Налаштування Prism…"
},
"Say what you do. Apple Intelligence sets Prism up for it, on this Mac.": {
"tr": "Ne yaptığını yaz. Apple Intelligence Prism’i ona göre bu Mac’te hazırlar.",
"es": "Di a qué te dedicas. Apple Intelligence configura Prism para ello, en este Mac.",
"pt": "Diga o que você faz. A Apple Intelligence configura o Prism para isso, neste Mac.",
"fr": "Dites ce que vous faites. Apple Intelligence configure Prism pour cela, sur ce Mac.",
"uk": "Напишіть, чим ви займаєтеся. Apple Intelligence налаштує Prism під це на цьому Mac."
},
"Say what you do, and Prism sets itself up for it.": {
"tr": "Ne yaptığını yaz, Prism kendini ona göre hazırlasın.",
"es": "Di a qué te dedicas y Prism se configura para ello.",
"pt": "Diga o que você faz e o Prism se configura para isso.",
"fr": "Dites ce que vous faites et Prism se configure pour cela.",
"uk": "Напишіть, чим ви займаєтеся, і Prism налаштується під це."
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
"Nothing changes in the other browser.": {
"tr": "Diğer tarayıcıda hiçbir şey değişmez.",
"es": "Nada cambia en el otro navegador.",
"pt": "Nada muda no outro navegador.",
"fr": "Rien ne change dans l’autre navigateur.",
"uk": "В іншому браузері нічого не зміниться."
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
"You can change this later in Settings.": {
"tr": "Bunu sonra Ayarlar’dan değiştirebilirsin.",
"es": "Puedes cambiarlo más tarde en Ajustes.",
"pt": "Pode alterar isto mais tarde nas Definições.",
"fr": "Vous pourrez changer cela plus tard dans les Réglages.",
"uk": "Це можна змінити пізніше в налаштуваннях."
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
"Prism already blocks ads and trackers.": {
"tr": "Prism reklamları ve izleyicileri şimdiden engelliyor.",
"es": "Prism ya bloquea anuncios y rastreadores.",
"pt": "O Prism já bloqueia anúncios e rastreadores.",
"fr": "Prism bloque déjà les publicités et les traqueurs.",
"uk": "Prism уже блокує рекламу й трекери."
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
