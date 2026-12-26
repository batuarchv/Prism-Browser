// 0.70 strings for page tools, web panels, Keyboard settings and memory per tab. Kept apart from locales.js so the
// threads working on it at the same time don't collide; like first-run-locales.js it only fills in missing keys. Works in
// the window (after locales.js) and in main.cjs (required once).
(function(){const add={
"New Private Tab": {
"tr": "Yeni Gizli Sekme",
"es": "Nueva pestaña privada",
"pt": "Novo separador privado",
"fr": "Nouvel onglet privé",
"uk": "Нова приватна вкладка"
},
"Next Tab": {
"tr": "Sonraki Sekme",
"es": "Pestaña siguiente",
"pt": "Separador seguinte",
"fr": "Onglet suivant",
"uk": "Наступна вкладка"
},
"Previous Tab": {
"tr": "Önceki Sekme",
"es": "Pestaña anterior",
"pt": "Separador anterior",
"fr": "Onglet précédent",
"uk": "Попередня вкладка"
},
"New tab and Beam": {
"tr": "Yeni sekme ve Işın",
"es": "Nueva pestaña y Haz",
"pt": "Novo separador e Feixe",
"fr": "Nouvel onglet et Faisceau",
"uk": "Нова вкладка і Промінь"
},
"A new tab opens a fresh page. Beam finds any tab, setting or action, or answers a sum.": {
"tr": "Yeni sekme boş bir sayfa açar. Işın herhangi bir sekmeyi, ayarı ya da eylemi bulur veya bir işlemin sonucunu verir.",
"es": "Una pestaña nueva abre una página en blanco. Haz encuentra cualquier pestaña, ajuste o acción, o resuelve una operación.",
"pt": "Um separador novo abre uma página em branco. O Feixe encontra qualquer separador, definição ou ação, ou resolve uma conta.",
"fr": "Un nouvel onglet ouvre une page vierge. Faisceau trouve un onglet, un réglage ou une action, ou répond à un calcul.",
"uk": "Нова вкладка відкриває чисту сторінку. Промінь знаходить будь-яку вкладку, налаштування чи дію або рахує вираз."
},
"Only the page: the sidebar and toolbar step aside until you move to the left edge (⇧⌘L).": {
"tr": "Yalnızca sayfa: kenar çubuğu ve araç çubuğu, sol kenara gelene kadar çekilir (⇧⌘L).",
"es": "Solo la página: la barra lateral y la de herramientas se apartan hasta que vas al borde izquierdo (⇧⌘L).",
"pt": "Só a página: a barra lateral e a de ferramentas afastam-se até ir à margem esquerda (⇧⌘L).",
"fr": "Seulement la page : la barre latérale et la barre d’outils s’effacent jusqu’à ce que vous alliez au bord gauche (⇧⌘L).",
"uk": "Лише сторінка: бічна панель і панель інструментів ховаються, доки ви не наведете вказівник на лівий край (⇧⌘L)."
},
"Downloads (⌥⌘L)": {
"tr": "İndirilenler (⌥⌘L)",
"es": "Descargas (⌥⌘L)",
"pt": "Transferências (⌥⌘L)",
"fr": "Téléchargements (⌥⌘L)",
"uk": "Завантаження (⌥⌘L)"
},
"Full-Page Screenshot": {
"tr": "Tam Sayfa Ekran Görüntüsü",
"es": "Captura de página completa",
"pt": "Captura de página inteira",
"fr": "Capture de la page entière",
"uk": "Знімок усієї сторінки"
},
"Screenshot of Visible Area": {
"tr": "Görünen Alanın Ekran Görüntüsü",
"es": "Captura del área visible",
"pt": "Captura da área visível",
"fr": "Capture de la zone visible",
"uk": "Знімок видимої області"
},
"Page Note…": {
"tr": "Sayfa Notu…",
"es": "Nota de la página…",
"pt": "Nota da página…",
"fr": "Note de la page…",
"uk": "Нотатка сторінки…"
},
"Show or Hide Web Panel": {
"tr": "Web Panelini Göster veya Gizle",
"es": "Mostrar u ocultar panel web",
"pt": "Mostrar ou ocultar painel web",
"fr": "Afficher ou masquer le panneau web",
"uk": "Показати або сховати вебпанель"
},
"Web Panels": {
"tr": "Web Panelleri",
"es": "Paneles web",
"pt": "Painéis web",
"fr": "Panneaux web",
"uk": "Вебпанелі"
},
"Add This Page as a Panel": {
"tr": "Bu Sayfayı Panel Olarak Ekle",
"es": "Añadir esta página como panel",
"pt": "Adicionar esta página como painel",
"fr": "Ajouter cette page comme panneau",
"uk": "Додати цю сторінку як панель"
},
"Close Panel": {
"tr": "Paneli Kapat",
"es": "Cerrar panel",
"pt": "Fechar painel",
"fr": "Fermer le panneau",
"uk": "Закрити панель"
},
"Open Panel": {
"tr": "Paneli Aç",
"es": "Abrir panel",
"pt": "Abrir painel",
"fr": "Ouvrir le panneau",
"uk": "Відкрити панель"
},
"Back to Start Page": {
"tr": "Başlangıç Sayfasına Dön",
"es": "Volver a la página inicial",
"pt": "Voltar à página inicial",
"fr": "Revenir à la page de départ",
"uk": "Повернутися на початкову сторінку"
},
"Open as Tab": {
"tr": "Sekme Olarak Aç",
"es": "Abrir como pestaña",
"pt": "Abrir como separador",
"fr": "Ouvrir dans un onglet",
"uk": "Відкрити як вкладку"
},
"Keep Loaded": {
"tr": "Yüklü Tut",
"es": "Mantener cargado",
"pt": "Manter carregado",
"fr": "Garder chargé",
"uk": "Тримати завантаженою"
},
"Remove from Sidebar": {
"tr": "Kenar Çubuğundan Kaldır",
"es": "Quitar de la barra lateral",
"pt": "Remover da barra lateral",
"fr": "Retirer de la barre latérale",
"uk": "Прибрати з бічної панелі"
},
"Take Screenshot": {
"tr": "Ekran Görüntüsü Al",
"es": "Hacer captura",
"pt": "Fazer captura",
"fr": "Faire une capture",
"uk": "Зробити знімок"
},
"Full Page": {
"tr": "Tam Sayfa",
"es": "Página completa",
"pt": "Página inteira",
"fr": "Page entière",
"uk": "Уся сторінка"
},
"Visible Area": {
"tr": "Görünen Alan",
"es": "Área visible",
"pt": "Área visível",
"fr": "Zone visible",
"uk": "Видима область"
},
"Show Page Note": {
"tr": "Sayfa Notunu Göster",
"es": "Mostrar nota de la página",
"pt": "Mostrar nota da página",
"fr": "Afficher la note de la page",
"uk": "Показати нотатку сторінки"
},
"Add Note to Page…": {
"tr": "Sayfaya Not Ekle…",
"es": "Añadir nota a la página…",
"pt": "Adicionar nota à página…",
"fr": "Ajouter une note à la page…",
"uk": "Додати нотатку до сторінки…"
},
"Full-page screenshot": {
"tr": "Tam sayfa ekran görüntüsü",
"es": "Captura de página completa",
"pt": "Captura de página inteira",
"fr": "Capture de la page entière",
"uk": "Знімок усієї сторінки"
},
"Screenshot of visible area": {
"tr": "Görünen alanın ekran görüntüsü",
"es": "Captura del área visible",
"pt": "Captura da área visível",
"fr": "Capture de la zone visible",
"uk": "Знімок видимої області"
},
"Show page note": {
"tr": "Sayfa notunu göster",
"es": "Mostrar nota de la página",
"pt": "Mostrar nota da página",
"fr": "Afficher la note de la page",
"uk": "Показати нотатку сторінки"
},
"Add a note to this page": {
"tr": "Bu sayfaya not ekle",
"es": "Añadir una nota a esta página",
"pt": "Adicionar uma nota a esta página",
"fr": "Ajouter une note à cette page",
"uk": "Додати нотатку до цієї сторінки"
},
"Saved what’s visible: this page can’t be captured whole": {
"tr": "Görünen kısım kaydedildi: bu sayfa bütün olarak alınamıyor",
"es": "Se guardó lo visible: esta página no se puede capturar entera",
"pt": "Guardado o que está visível: esta página não pode ser capturada inteira",
"fr": "Partie visible enregistrée : cette page ne peut pas être capturée en entier",
"uk": "Збережено видиму частину: цю сторінку не можна зняти повністю"
},
"Saved the first 40,000 points of the page · copied": {
"tr": "Sayfanın ilk 40.000 noktası kaydedildi · kopyalandı",
"es": "Se guardaron los primeros 40.000 puntos de la página · copiada",
"pt": "Guardados os primeiros 40 000 pontos da página · copiada",
"fr": "Les 40 000 premiers points de la page ont été enregistrés · copiée",
"uk": "Збережено перші 40 000 точок сторінки · скопійовано"
},
"Full-page screenshot saved · copied": {
"tr": "Tam sayfa ekran görüntüsü kaydedildi · kopyalandı",
"es": "Captura de página completa guardada · copiada",
"pt": "Captura de página inteira guardada · copiada",
"fr": "Capture de la page entière enregistrée · copiée",
"uk": "Знімок усієї сторінки збережено · скопійовано"
},
"Screenshot saved · copied": {
"tr": "Ekran görüntüsü kaydedildi · kopyalandı",
"es": "Captura guardada · copiada",
"pt": "Captura guardada · copiada",
"fr": "Capture enregistrée · copiée",
"uk": "Знімок збережено · скопійовано"
},
"Show in Finder": {
"tr": "Finder’da Göster",
"es": "Mostrar en Finder",
"pt": "Mostrar no Finder",
"fr": "Afficher dans le Finder",
"uk": "Показати у Finder"
},
"Open a page to take a screenshot.": {
"tr": "Ekran görüntüsü almak için bir sayfa aç.",
"es": "Abre una página para hacer una captura.",
"pt": "Abra uma página para fazer uma captura.",
"fr": "Ouvrez une page pour faire une capture.",
"uk": "Відкрийте сторінку, щоб зробити знімок."
},
"The page could not be captured.": {
"tr": "Sayfanın görüntüsü alınamadı.",
"es": "No se pudo capturar la página.",
"pt": "Não foi possível capturar a página.",
"fr": "La page n’a pas pu être capturée.",
"uk": "Не вдалося зняти сторінку."
},
"Notes are off in Private.": {
"tr": "Gizli’de notlar kapalı.",
"es": "Las notas están desactivadas en Privado.",
"pt": "As notas estão desativadas no Privado.",
"fr": "Les notes sont désactivées en Privé.",
"uk": "У приватному режимі нотатки вимкнено."
},
"Notes can be added to web pages.": {
"tr": "Notlar web sayfalarına eklenebilir.",
"es": "Las notas se pueden añadir a páginas web.",
"pt": "As notas podem ser adicionadas a páginas web.",
"fr": "Les notes peuvent être ajoutées aux pages web.",
"uk": "Нотатки можна додавати до вебсторінок."
},
"Add a web panel from the sidebar’s right-click menu.": {
"tr": "Kenar çubuğuna sağ tıklayıp bir web paneli ekle.",
"es": "Añade un panel web desde el menú contextual de la barra lateral.",
"pt": "Adicione um painel web a partir do menu de clique direito da barra lateral.",
"fr": "Ajoutez un panneau web depuis le menu contextuel de la barre latérale.",
"uk": "Додайте вебпанель із контекстного меню бічної панелі."
},
"Page note": {
"tr": "Sayfa notu",
"es": "Nota de la página",
"pt": "Nota da página",
"fr": "Note de la page",
"uk": "Нотатка сторінки"
},
"Add page note": {
"tr": "Sayfa notu ekle",
"es": "Añadir nota",
"pt": "Adicionar nota",
"fr": "Ajouter une note",
"uk": "Додати нотатку"
},
"Not saved yet": {
"tr": "Henüz kaydedilmedi",
"es": "Aún no se ha guardado",
"pt": "Ainda não guardada",
"fr": "Pas encore enregistrée",
"uk": "Ще не збережено"
},
"Saved": {
"tr": "Kaydedildi",
"es": "Guardada",
"pt": "Guardada",
"fr": "Enregistrée",
"uk": "Збережено"
},
"Empty notes are not kept": {
"tr": "Boş notlar saklanmaz",
"es": "Las notas vacías no se guardan",
"pt": "As notas vazias não são guardadas",
"fr": "Les notes vides ne sont pas gardées",
"uk": "Порожні нотатки не зберігаються"
},
"Write anything you want to remember about this page…": {
"tr": "Bu sayfa hakkında hatırlamak istediğin her şeyi yaz…",
"es": "Escribe lo que quieras recordar de esta página…",
"pt": "Escreva o que quiser lembrar sobre esta página…",
"fr": "Écrivez ce que vous voulez retenir de cette page…",
"uk": "Запишіть усе, що хочете пам’ятати про цю сторінку…"
},
"Only on this Mac": {
"tr": "Yalnızca bu Mac’te",
"es": "Solo en este Mac",
"pt": "Apenas neste Mac",
"fr": "Uniquement sur ce Mac",
"uk": "Лише на цьому Mac"
},
"Delete note": {
"tr": "Notu sil",
"es": "Eliminar nota",
"pt": "Apagar nota",
"fr": "Supprimer la note",
"uk": "Видалити нотатку"
},
"Saved as you type": {
"tr": "Yazdıkça kaydedilir",
"es": "Se guarda mientras escribes",
"pt": "Guardada enquanto escreve",
"fr": "Enregistrée pendant la saisie",
"uk": "Зберігається під час введення"
},
"Sleeping · no memory": {
"tr": "Uyuyor · bellek kullanmıyor",
"es": "En reposo · sin memoria",
"pt": "Em repouso · sem memória",
"fr": "En veille · aucune mémoire",
"uk": "Спить · без пам’яті"
},
"Memory: less than 1 MB": {
"tr": "Bellek: 1 MB’tan az",
"es": "Memoria: menos de 1 MB",
"pt": "Memória: menos de 1 MB",
"fr": "Mémoire : moins de 1 Mo",
"uk": "Пам’ять: менше 1 МБ"
},
"Memory: about {mb} MB · shared by {n} tabs": {
"tr": "Bellek: yaklaşık {mb} MB · {n} sekme paylaşıyor",
"es": "Memoria: unos {mb} MB · compartida por {n} pestañas",
"pt": "Memória: cerca de {mb} MB · partilhada por {n} separadores",
"fr": "Mémoire : environ {mb} Mo · partagée par {n} onglets",
"uk": "Пам’ять: близько {mb} МБ · спільна для {n} вкладок"
},
"Memory: {mb} MB": {
"tr": "Bellek: {mb} MB",
"es": "Memoria: {mb} MB",
"pt": "Memória: {mb} MB",
"fr": "Mémoire : {mb} Mo",
"uk": "Пам’ять: {mb} МБ"
},
"Tabs using the most memory": {
"tr": "En çok bellek kullanan sekmeler",
"es": "Pestañas que más memoria usan",
"pt": "Separadores que usam mais memória",
"fr": "Onglets qui utilisent le plus de mémoire",
"uk": "Вкладки, що використовують найбільше пам’яті"
},
"shared by {n}": {
"tr": "{n} sekme paylaşıyor",
"es": "compartida por {n}",
"pt": "partilhada por {n}",
"fr": "partagée par {n}",
"uk": "спільна для {n}"
},
"Put this tab to sleep": {
"tr": "Bu sekmeyi uyut",
"es": "Poner esta pestaña en reposo",
"pt": "Pôr este separador em repouso",
"fr": "Mettre cet onglet en veille",
"uk": "Приспати цю вкладку"
},
"This tab stays awake: it is open, playing, protected or has unsaved changes.": {
"tr": "Bu sekme uyanık kalıyor: açık, çalıyor, korunuyor ya da kaydedilmemiş değişiklikleri var.",
"es": "Esta pestaña sigue activa: está abierta, reproduciendo, protegida o tiene cambios sin guardar.",
"pt": "Este separador fica ativo: está aberto, a reproduzir, protegido ou tem alterações por guardar.",
"fr": "Cet onglet reste actif : il est ouvert, joue un son, est protégé ou a des modifications non enregistrées.",
"uk": "Ця вкладка не спить: вона відкрита, відтворює звук, захищена або має незбережені зміни."
},
"Add a web panel": {
"tr": "Web paneli ekle",
"es": "Añadir un panel web",
"pt": "Adicionar um painel web",
"fr": "Ajouter un panneau web",
"uk": "Додати вебпанель"
},
"Panel options": {
"tr": "Panel seçenekleri",
"es": "Opciones del panel",
"pt": "Opções do painel",
"fr": "Options du panneau",
"uk": "Параметри панелі"
},
"Close panel": {
"tr": "Paneli kapat",
"es": "Cerrar panel",
"pt": "Fechar painel",
"fr": "Fermer le panneau",
"uk": "Закрити панель"
},
"Calendar": {
"tr": "Takvim",
"es": "Calendario",
"pt": "Calendário",
"fr": "Calendrier",
"uk": "Календар"
},
"Keyboard": {
"tr": "Klavye",
"es": "Teclado",
"pt": "Teclado",
"fr": "Clavier",
"uk": "Клавіатура"
},
"Change the keys for Prism’s commands. Click a shortcut, then press the new keys.": {
"tr": "Prism komutlarının tuşlarını değiştir. Bir kısayola tıkla, sonra yeni tuşlara bas.",
"es": "Cambia las teclas de los comandos de Prism. Haz clic en un atajo y pulsa las teclas nuevas.",
"pt": "Altere as teclas dos comandos do Prism. Clique num atalho e prima as novas teclas.",
"fr": "Changez les touches des commandes de Prism. Cliquez sur un raccourci, puis appuyez sur les nouvelles touches.",
"uk": "Змініть клавіші для команд Prism. Натисніть скорочення, а потім нові клавіші."
},
"Restore All Defaults": {
"tr": "Tümünü Varsayılana Döndür",
"es": "Restaurar todo",
"pt": "Repor tudo",
"fr": "Tout rétablir",
"uk": "Відновити все за замовчуванням"
},
"None": {
"tr": "Yok",
"es": "Ninguno",
"pt": "Nenhum",
"fr": "Aucun",
"uk": "Немає"
},
"Type shortcut…": {
"tr": "Kısayola bas…",
"es": "Pulsa el atajo…",
"pt": "Prima o atalho…",
"fr": "Tapez le raccourci…",
"uk": "Натисніть скорочення…"
},
"{command} has no shortcut now.": {
"tr": "{command} artık kısayolsuz.",
"es": "{command} ya no tiene atajo.",
"pt": "{command} já não tem atalho.",
"fr": "{command} n’a plus de raccourci.",
"uk": "{command} тепер без скорочення."
},
"Use ⌘ or ⌃ with a letter, number or symbol, or a function key.": {
"tr": "⌘ ya da ⌃ ile bir harf, rakam veya simge kullan, ya da bir fonksiyon tuşu.",
"es": "Usa ⌘ o ⌃ con una letra, número o símbolo, o una tecla de función.",
"pt": "Use ⌘ ou ⌃ com uma letra, número ou símbolo, ou uma tecla de função.",
"fr": "Utilisez ⌘ ou ⌃ avec une lettre, un chiffre ou un symbole, ou une touche de fonction.",
"uk": "Використайте ⌘ або ⌃ з літерою, цифрою чи символом, або функціональну клавішу."
},
"{key} stays with macOS and text editing. Choose another.": {
"tr": "{key} macOS ve metin düzenleme için ayrılmış. Başka bir tane seç.",
"es": "{key} queda para macOS y la edición de texto. Elige otro.",
"pt": "{key} fica para o macOS e a edição de texto. Escolha outro.",
"fr": "{key} reste à macOS et à l’édition de texte. Choisissez-en un autre.",
"uk": "{key} зарезервовано для macOS і редагування тексту. Виберіть інше."
},
"{key} moved from {other} to {command}.": {
"tr": "{key}, {other} komutundan {command} komutuna taşındı.",
"es": "{key} pasó de {other} a {command}.",
"pt": "{key} passou de {other} para {command}.",
"fr": "{key} est passé de {other} à {command}.",
"uk": "{key} перенесено з «{other}» на «{command}»."
},
"Click to change": {
"tr": "Değiştirmek için tıkla",
"es": "Haz clic para cambiar",
"pt": "Clique para alterar",
"fr": "Cliquez pour modifier",
"uk": "Натисніть, щоб змінити"
},
"Use the default": {
"tr": "Varsayılanı kullan",
"es": "Usar el predeterminado",
"pt": "Usar a predefinição",
"fr": "Utiliser la valeur par défaut",
"uk": "Використати типове"
},
"Screenshot": {
"tr": "Ekran görüntüsü",
"es": "Captura",
"pt": "Captura",
"fr": "Capture",
"uk": "Знімок"
}
};
const catalog=globalThis.PrismLanguages?.catalog||(typeof module!=='undefined'&&typeof require==='function'?require('./locales.js').catalog:null);if(!catalog)return;for(const [key,value] of Object.entries(add))if(!catalog[key])catalog[key]=value;
if(typeof module!=='undefined'&&module.exports)module.exports=add;})();
