// Agents strings (0.1 Beta, src/agent-access-ui.js and the approval question in main.cjs). Like integrations-locales.js,
// they only fill in keys the main catalog doesn't already have.
(function(){const add={
"Connected": {"tr": "Bağlı", "es": "Conectadas", "pt": "Ligadas", "fr": "Connectées", "uk": "Під’єднано"},
"Agents": {
"tr": "Ajanlar",
"es": "Agentes",
"pt": "Agentes",
"fr": "Agents",
"uk": "Агенти"
},
"Let apps use Prism": {
"tr": "Uygulamalar Prism’i kullanabilsin",
"es": "Permitir que las apps usen Prism",
"pt": "Permitir que apps usem o Prism",
"fr": "Autoriser les apps à utiliser Prism",
"uk": "Дозволити програмам користуватися Prism"
},
"Claude Code, Codex and other apps that use MCP can open pages, read them, and click and type in your tabs. Each app asks you first. Private, locked spaces and saved passwords stay out of reach.": {
"tr": "Claude Code, Codex ve MCP kullanan diğer uygulamalar sayfa açabilir, okuyabilir, sekmelerinde tıklayıp yazabilir. Her uygulama önce sana sorar. Gizli mod, kilitli alanlar ve kayıtlı şifreler erişim dışında kalır.",
"es": "Claude Code, Codex y otras apps que usan MCP pueden abrir páginas, leerlas y hacer clic y escribir en tus pestañas. Cada app te pregunta primero. Privado, los espacios bloqueados y las contraseñas guardadas quedan fuera de su alcance.",
"pt": "O Claude Code, o Codex e outras apps que usam MCP podem abrir páginas, lê-las e clicar e escrever nos seus separadores. Cada app pergunta primeiro. Privado, espaços bloqueados e palavras-passe guardadas ficam fora do alcance.",
"fr": "Claude Code, Codex et les autres apps qui utilisent MCP peuvent ouvrir des pages, les lire, cliquer et écrire dans vos onglets. Chaque app vous demande d’abord. Privé, les espaces verrouillés et les mots de passe enregistrés restent hors de portée.",
"uk": "Claude Code, Codex та інші програми з MCP можуть відкривати сторінки, читати їх, натискати й друкувати у ваших вкладках. Кожна програма спершу питає вас. Приватний режим, заблоковані простори та збережені паролі лишаються недоступними."
},
"Paste in Terminal, then start Claude Code.": {
"tr": "Terminal’e yapıştır, sonra Claude Code’u başlat.",
"es": "Pégalo en Terminal y luego abre Claude Code.",
"pt": "Cole no Terminal e depois inicie o Claude Code.",
"fr": "Collez-la dans Terminal, puis lancez Claude Code.",
"uk": "Вставте в Термінал і запустіть Claude Code."
},
"Add to ~/.codex/config.toml.": {
"tr": "~/.codex/config.toml dosyasına ekle.",
"es": "Añádelo a ~/.codex/config.toml.",
"pt": "Adicione a ~/.codex/config.toml.",
"fr": "Ajoutez-le à ~/.codex/config.toml.",
"uk": "Додайте до ~/.codex/config.toml."
},
"Other apps": {
"tr": "Diğer uygulamalar",
"es": "Otras apps",
"pt": "Outras apps",
"fr": "Autres apps",
"uk": "Інші програми"
},
"For apps that take an MCP server as JSON.": {
"tr": "MCP sunucusunu JSON olarak alan uygulamalar için.",
"es": "Para apps que aceptan un servidor MCP en JSON.",
"pt": "Para apps que aceitam um servidor MCP em JSON.",
"fr": "Pour les apps qui prennent un serveur MCP en JSON.",
"uk": "Для програм, що приймають MCP-сервер як JSON."
},
"Key": {
"tr": "Anahtar",
"es": "Clave",
"pt": "Chave",
"fr": "Clé",
"uk": "Ключ"
},
"Apps using the old key stop working until you copy the setup again.": {
"tr": "Eski anahtarı kullanan uygulamalar, kurulumu yeniden kopyalayana kadar çalışmaz.",
"es": "Las apps con la clave antigua dejan de funcionar hasta que copies la configuración otra vez.",
"pt": "As apps com a chave antiga deixam de funcionar até copiar a configuração de novo.",
"fr": "Les apps qui utilisent l’ancienne clé cessent de fonctionner jusqu’à ce que vous recopiiez la configuration.",
"uk": "Програми зі старим ключем перестануть працювати, доки ви знову не скопіюєте налаштування."
},
"New Key": {
"tr": "Yeni Anahtar",
"es": "Nueva clave",
"pt": "Nova chave",
"fr": "Nouvelle clé",
"uk": "Новий ключ"
},
"Copy Command": {
"tr": "Komutu Kopyala",
"es": "Copiar comando",
"pt": "Copiar comando",
"fr": "Copier la commande",
"uk": "Скопіювати команду"
},
"Copy Settings": {
"tr": "Ayarları Kopyala",
"es": "Copiar ajustes",
"pt": "Copiar definições",
"fr": "Copier les réglages",
"uk": "Скопіювати налаштування"
},
"Copy JSON": {
"tr": "JSON’u Kopyala",
"es": "Copiar JSON",
"pt": "Copiar JSON",
"fr": "Copier le JSON",
"uk": "Скопіювати JSON"
},
"Connected just now": {
"tr": "Az önce bağlandı",
"es": "Conectada ahora mismo",
"pt": "Ligada agora mesmo",
"fr": "Connectée à l’instant",
"uk": "Щойно під’єднано"
},
"Connected {n} min ago": {
"tr": "{n} dk önce bağlandı",
"es": "Conectada hace {n} min",
"pt": "Ligada há {n} min",
"fr": "Connectée il y a {n} min",
"uk": "Під’єднано {n} хв тому"
},
"Asks before its first action": {
"tr": "İlk işlemden önce sorar",
"es": "Pregunta antes de su primera acción",
"pt": "Pergunta antes da primeira ação",
"fr": "Demande avant sa première action",
"uk": "Спитає перед першою дією"
},
"Always allowed": {
"tr": "Her zaman izinli",
"es": "Siempre permitidas",
"pt": "Sempre permitidas",
"fr": "Toujours autorisées",
"uk": "Завжди дозволено"
},
"Prism couldn’t start the server.": {
"tr": "Prism sunucuyu başlatamadı.",
"es": "Prism no ha podido iniciar el servidor.",
"pt": "O Prism não conseguiu iniciar o servidor.",
"fr": "Prism n’a pas pu démarrer le serveur.",
"uk": "Prism не вдалося запустити сервер."
},
"Let “{name}” use Prism?": {
"tr": "“{name}” Prism’i kullanabilsin mi?",
"es": "¿Permitir que “{name}” use Prism?",
"pt": "Permitir que “{name}” use o Prism?",
"fr": "Autoriser « {name} » à utiliser Prism ?",
"uk": "Дозволити «{name}» користуватися Prism?"
},
"It can open pages, read them, and click and type in your tabs, including sites you’re signed in to. Private, locked spaces and saved passwords stay out of reach.": {
"tr": "Sayfa açabilir, okuyabilir, giriş yaptığın siteler dahil sekmelerinde tıklayıp yazabilir. Gizli mod, kilitli alanlar ve kayıtlı şifreler erişim dışında kalır.",
"es": "Podrá abrir páginas, leerlas y hacer clic y escribir en tus pestañas, también en sitios donde has iniciado sesión. Privado, los espacios bloqueados y las contraseñas guardadas quedan fuera de su alcance.",
"pt": "Poderá abrir páginas, lê-las e clicar e escrever nos seus separadores, incluindo sites com sessão iniciada. Privado, espaços bloqueados e palavras-passe guardadas ficam fora do alcance.",
"fr": "Elle pourra ouvrir des pages, les lire, cliquer et écrire dans vos onglets, y compris sur les sites où vous êtes connecté. Privé, les espaces verrouillés et les mots de passe enregistrés restent hors de portée.",
"uk": "Вона зможе відкривати сторінки, читати їх, натискати й друкувати у вкладках, зокрема на сайтах, де ви ввійшли. Приватний режим, заблоковані простори та збережені паролі лишаються недоступними."
},
"Don’t Allow": {
"tr": "İzin Verme",
"es": "No permitir",
"pt": "Não permitir",
"fr": "Ne pas autoriser",
"uk": "Не дозволяти"
},
"Always allow {name}": {
"tr": "{name} için her zaman izin ver",
"es": "Permitir siempre a {name}",
"pt": "Permitir sempre a {name}",
"fr": "Toujours autoriser {name}",
"uk": "Завжди дозволяти {name}"
},
"{name} is using Prism": {
"tr": "{name} Prism’i kullanıyor",
"es": "{name} está usando Prism",
"pt": "{name} está a usar o Prism",
"fr": "{name} utilise Prism",
"uk": "{name} користується Prism"
},
"It can open, read and use your tabs. Turn it off in Settings → Extensions.": {
"tr": "Sekmelerini açabilir, okuyabilir ve kullanabilir. Ayarlar → Uzantılar’dan kapatabilirsin.",
"es": "Puede abrir, leer y usar tus pestañas. Desactívalo en Ajustes → Extensiones.",
"pt": "Pode abrir, ler e usar os seus separadores. Desative em Definições → Extensões.",
"fr": "Elle peut ouvrir, lire et utiliser vos onglets. Désactivez-la dans Réglages → Extensions.",
"uk": "Вона може відкривати, читати й використовувати вкладки. Вимкніть у Параметрах → Розширення."
}
};const catalog=globalThis.PrismLanguages?.catalog||(typeof require==='function'?require('./locales.js').catalog:null);if(!catalog)return;for(const [key,value] of Object.entries(add))if(!catalog[key])catalog[key]=value;})();
