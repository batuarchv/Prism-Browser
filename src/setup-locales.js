// Strings of the ready-made setups (src/setup-presets.js, setup-plan.cjs): the "for …" phrases, the names of the spaces a
// setup makes and the feature lines it points out. A phrase keeps its braces around the word that changes. Like the other
// *-locales.js files this only fills keys the main catalog doesn't already have, in the window and in the main process.
(function(){const add={
"for {designers}": {
"tr": "{tasarımcılar} için",
"es": "para {diseñadores}",
"pt": "para {designers}",
"fr": "pour les {designers}",
"uk": "для {дизайнерів}"
},
"for {developers}": {
"tr": "{geliştiriciler} için",
"es": "para {desarrolladores}",
"pt": "para {desenvolvedores}",
"fr": "pour les {développeurs}",
"uk": "для {розробників}"
},
"for {students}": {
"tr": "{öğrenciler} için",
"es": "para {estudiantes}",
"pt": "para {estudantes}",
"fr": "pour les {étudiants}",
"uk": "для {студентів}"
},
"for {teachers}": {
"tr": "{öğretmenler} için",
"es": "para {docentes}",
"pt": "para {professores}",
"fr": "pour les {enseignants}",
"uk": "для {вчителів}"
},
"for {every day}": {
"tr": "{her gün} için",
"es": "para {el día a día}",
"pt": "para {o dia a dia}",
"fr": "pour {tous les jours}",
"uk": "для {щоденних справ}"
},
"for {…}": {
"tr": "{…} için",
"es": "para {…}",
"pt": "para {…}",
"fr": "pour {…}",
"uk": "для {…}"
},
"for {gamers}": {
"tr": "{oyuncular} için",
"es": "para {gamers}",
"pt": "para {gamers}",
"fr": "pour {les joueurs}",
"uk": "для {геймерів}"
},
"for {photographers}": {
"tr": "{fotoğrafçılar} için",
"es": "para {fotógrafos}",
"pt": "para {fotógrafos}",
"fr": "pour {les photographes}",
"uk": "для {фотографів}"
},
"for {music producers}": {
"tr": "{müzik prodüktörleri} için",
"es": "para {productores musicales}",
"pt": "para {produtores musicais}",
"fr": "pour {les beatmakers}",
"uk": "для {музичних продюсерів}"
},
"for {illustrators}": {
"tr": "{illüstratörler} için",
"es": "para {ilustradores}",
"pt": "para {ilustradores}",
"fr": "pour {les illustrateurs}",
"uk": "для {ілюстраторів}"
},
"for {streamers}": {
"tr": "{yayıncılar} için",
"es": "para {streamers}",
"pt": "para {streamers}",
"fr": "pour {les streamers}",
"uk": "для {стрімерів}"
},
"for {architects}": {
"tr": "{mimarlar} için",
"es": "para {arquitectos}",
"pt": "para {arquitetos}",
"fr": "pour {les architectes}",
"uk": "для {архітекторів}"
},
"for {filmmakers}": {
"tr": "{film yapımcıları} için",
"es": "para {cineastas}",
"pt": "para {cineastas}",
"fr": "pour {les cinéastes}",
"uk": "для {режисерів}"
},
"for {3D artists}": {
"tr": "{3D sanatçılar} için",
"es": "para {artistas 3D}",
"pt": "para {artistas 3D}",
"fr": "pour {les artistes 3D}",
"uk": "для {3D-художників}"
},
"for {lawyers}": {
"tr": "{avukatlar} için",
"es": "para {abogados}",
"pt": "para {advogados}",
"fr": "pour {les avocats}",
"uk": "для {юристів}"
},
"for {chefs}": {
"tr": "{aşçılar} için",
"es": "para {cocineros}",
"pt": "para {cozinheiros}",
"fr": "pour {les cuisiniers}",
"uk": "для {кухарів}"
},
"Personal": {
"tr": "Kişisel",
"es": "Personal",
"pt": "Pessoal",
"fr": "Personnel",
"uk": "Особисте"
},
"Work": {
"tr": "İş",
"es": "Trabajo",
"pt": "Trabalho",
"fr": "Travail",
"uk": "Робота"
},
"Studio": {
"tr": "Stüdyo",
"es": "Estudio",
"pt": "Estúdio",
"fr": "Studio",
"uk": "Студія"
},
"Inspiration": {
"tr": "İlham",
"es": "Inspiración",
"pt": "Inspiração",
"fr": "Inspiration",
"uk": "Натхнення"
},
"Code": {
"tr": "Kod",
"es": "Código",
"pt": "Código",
"fr": "Code",
"uk": "Код"
},
"Docs": {
"tr": "Dokümanlar",
"es": "Documentación",
"pt": "Documentação",
"fr": "Documentation",
"uk": "Документація"
},
"School": {
"tr": "Okul",
"es": "Estudios",
"pt": "Estudos",
"fr": "Études",
"uk": "Навчання"
},
"Research": {
"tr": "Araştırma",
"es": "Investigación",
"pt": "Pesquisa",
"fr": "Recherche",
"uk": "Дослідження"
},
"Classes": {
"tr": "Dersler",
"es": "Clases",
"pt": "Aulas",
"fr": "Cours",
"uk": "Уроки"
},
"Materials": {
"tr": "Materyaller",
"es": "Materiales",
"pt": "Materiais",
"fr": "Supports",
"uk": "Матеріали"
},
"Music": {
"tr": "Müzik",
"es": "Música",
"pt": "Música",
"fr": "Musique",
"uk": "Музика"
},
"Photos": {
"tr": "Fotoğraflar",
"es": "Fotos",
"pt": "Fotos",
"fr": "Photos",
"uk": "Фото"
},
"Writing": {
"tr": "Yazı",
"es": "Escritura",
"pt": "Escrita",
"fr": "Écriture",
"uk": "Тексти"
},
"Reading": {
"tr": "Okuma",
"es": "Lectura",
"pt": "Leitura",
"fr": "Lecture",
"uk": "Читання"
},
"Projects": {
"tr": "Projeler",
"es": "Proyectos",
"pt": "Projetos",
"fr": "Projets",
"uk": "Проєкти"
},
"Gaming": {
"tr": "Oyun",
"es": "Juegos",
"pt": "Jogos",
"fr": "Jeux",
"uk": "Ігри"
},
"Boards for references and ideas": {
"tr": "Referanslar ve fikirler için panolar",
"es": "Tableros para referencias e ideas",
"pt": "Quadros para referências e ideias",
"fr": "Des tableaux pour vos références et vos idées",
"uk": "Дошки для референсів та ідей"
},
"Pick any color from a page": {
"tr": "Sayfadaki herhangi bir rengi al",
"es": "Toma cualquier color de una página",
"pt": "Pegue qualquer cor de uma página",
"fr": "Prélevez n’importe quelle couleur sur une page",
"uk": "Беріть будь-який колір зі сторінки"
},
"See which fonts a page uses": {
"tr": "Bir sayfanın hangi yazı tiplerini kullandığını gör",
"es": "Mira qué fuentes usa una página",
"pt": "Veja quais fontes uma página usa",
"fr": "Voyez quelles polices une page utilise",
"uk": "Дивіться, які шрифти використовує сторінка"
},
"Every image on a page in one grid": {
"tr": "Sayfadaki bütün görseller tek ızgarada",
"es": "Todas las imágenes de una página en una cuadrícula",
"pt": "Todas as imagens de uma página numa grade",
"fr": "Toutes les images d’une page dans une seule grille",
"uk": "Усі зображення сторінки в одній сітці"
},
"A page on phone, tablet and desktop side by side": {
"tr": "Bir sayfa telefonda, tablette ve masaüstünde yan yana",
"es": "Una página en teléfono, tableta y ordenador, lado a lado",
"pt": "Uma página no telefone, no tablet e no computador, lado a lado",
"fr": "Une page sur téléphone, tablette et ordinateur, côte à côte",
"uk": "Сторінка на телефоні, планшеті й комп’ютері поруч"
},
"Inspect any page": {
"tr": "Her sayfayı incele",
"es": "Inspecciona cualquier página",
"pt": "Inspecione qualquer página",
"fr": "Inspectez n’importe quelle page",
"uk": "Інспектуйте будь-яку сторінку"
},
"Keep a tab awake while it works": {
"tr": "Çalışan sekmeyi uyanık tut",
"es": "Mantén despierta una pestaña mientras trabaja",
"pt": "Mantenha uma aba acordada enquanto ela trabalha",
"fr": "Gardez un onglet éveillé pendant qu’il travaille",
"uk": "Не давайте вкладці заснути, поки вона працює"
},
"Open a link in Lens without leaving the page": {
"tr": "Sayfadan ayrılmadan bir bağlantıyı Lens’te aç",
"es": "Abre un enlace en Lens sin salir de la página",
"pt": "Abra um link no Lens sem sair da página",
"fr": "Ouvrez un lien dans Lens sans quitter la page",
"uk": "Відкривайте посилання в Lens, не залишаючи сторінку"
},
"Save pages to read later": {
"tr": "Sayfaları sonra okumak için kaydet",
"es": "Guarda páginas para leerlas después",
"pt": "Guarde páginas para ler depois",
"fr": "Gardez des pages à lire plus tard",
"uk": "Зберігайте сторінки, щоб прочитати пізніше"
},
"Read articles without the clutter": {
"tr": "Yazıları dağınıklık olmadan oku",
"es": "Lee artículos sin distracciones",
"pt": "Leia artigos sem distrações",
"fr": "Lisez les articles sans rien autour",
"uk": "Читайте статті без зайвого"
},
"Translate a page on this Mac": {
"tr": "Bir sayfayı bu Mac’te çevir",
"es": "Traduce una página en este Mac",
"pt": "Traduza uma página neste Mac",
"fr": "Traduisez une page sur ce Mac",
"uk": "Перекладайте сторінку на цьому Mac"
},
"Leave a note on any page": {
"tr": "Her sayfaya not bırak",
"es": "Deja una nota en cualquier página",
"pt": "Deixe uma nota em qualquer página",
"fr": "Laissez une note sur n’importe quelle page",
"uk": "Залишайте нотатку на будь-якій сторінці"
},
"Capture a whole page as one image": {
"tr": "Bütün sayfayı tek görsel olarak yakala",
"es": "Captura una página entera en una imagen",
"pt": "Capture uma página inteira numa só imagem",
"fr": "Capturez une page entière en une image",
"uk": "Знімайте всю сторінку одним зображенням"
},
"Focus keeps you on what you are making": {
"tr": "Odak, seni yaptığın işte tutar",
"es": "Concentración te mantiene en lo que estás creando",
"pt": "O Foco mantém você no que está criando",
"fr": "Concentration vous garde sur ce que vous créez",
"uk": "Фокус тримає вас на тому, що ви створюєте"
},
"Spectrum shows where your day went": {
"tr": "Spectrum, günün nereye gittiğini gösterir",
"es": "Spectrum muestra en qué se fue tu día",
"pt": "O Spectrum mostra para onde foi o seu dia",
"fr": "Spectrum montre où est passée votre journée",
"uk": "Spectrum показує, куди пішов ваш день"
},
"Find the tempo and key of a song": {
"tr": "Bir şarkının temposunu ve tonunu bul",
"es": "Detecta el tempo y la tonalidad de una canción",
"pt": "Descubra o andamento e o tom de uma música",
"fr": "Trouvez le tempo et la tonalité d’un morceau",
"uk": "Визначайте темп і тональність пісні"
},
"Keep a site open in the sidebar": {
"tr": "Bir siteyi kenar çubuğunda açık tut",
"es": "Ten un sitio abierto en la barra lateral",
"pt": "Mantenha um site aberto na barra lateral",
"fr": "Gardez un site ouvert dans la barre latérale",
"uk": "Тримайте сайт відкритим у бічній панелі"
},
"Open, find or ask from one box": {
"tr": "Aç, bul ya da sor; hepsi tek kutudan",
"es": "Abre, busca o pregunta desde un solo cuadro",
"pt": "Abra, encontre ou pergunte numa só caixa",
"fr": "Ouvrez, trouvez ou demandez depuis une seule case",
"uk": "Відкривайте, шукайте чи питайте в одному полі"
},
"Work and life in separate spaces": {
"tr": "İş ve hayat ayrı alanlarda",
"es": "Trabajo y vida en espacios separados",
"pt": "Trabalho e vida em espaços separados",
"fr": "Travail et vie dans des espaces séparés",
"uk": "Робота й життя в окремих просторах"
},
"Tidy old tabs in one go": {
"tr": "Eski sekmeleri tek seferde topla",
"es": "Ordena las pestañas viejas de una vez",
"pt": "Arrume as abas antigas de uma vez",
"fr": "Rangez les vieux onglets d’un coup",
"uk": "Прибирайте старі вкладки за раз"
},
"Idle tabs sleep to save memory": {
"tr": "Boştaki sekmeler bellek için uyur",
"es": "Las pestañas inactivas duermen para ahorrar memoria",
"pt": "Abas paradas dormem para poupar memória",
"fr": "Les onglets inactifs dorment pour économiser la mémoire",
"uk": "Неактивні вкладки засинають, щоб берегти пам’ять"
},
"Ads and trackers blocked from the start": {
"tr": "Reklamlar ve izleyiciler baştan engelli",
"es": "Anuncios y rastreadores bloqueados desde el principio",
"pt": "Anúncios e rastreadores bloqueados desde o início",
"fr": "Publicités et traqueurs bloqués dès le départ",
"uk": "Рекламу й трекери заблоковано від початку"
},
"Passwords checked for leaks": {
"tr": "Parolalar sızıntılara karşı denetlenir",
"es": "Contraseñas revisadas contra filtraciones",
"pt": "Senhas verificadas contra vazamentos",
"fr": "Mots de passe vérifiés contre les fuites",
"uk": "Паролі перевіряються на витоки"
}
};
// Space names of the fields in setup-catalog.cjs, one line each: tr|es|pt|fr|uk.
const SPACES={
 "Chess":"Satranç|Ajedrez|Xadrez|Échecs|Шахи",
 "Game night":"Oyun gecesi|Noche de juegos|Noite de jogos|Soirée jeux|Вечір ігор",
 "Speedruns":"Speedrun|Speedruns|Speedruns|Speedruns|Спідрани",
 "Racing":"Yarış|Carreras|Corridas|Course|Перегони",
 "Stream":"Yayın|Directo|Live|Live|Стрім",
 "Game":"Oyun|Juego|Jogo|Jeu|Гра",
 "Pixels":"Pikseller|Píxeles|Pixels|Pixels|Пікселі",
 "Anime":"Anime|Anime|Anime|Anime|Аніме",
 "Hardware":"Donanım|Hardware|Hardware|Matériel|Залізо",
 "Tech":"Teknoloji|Tecnología|Tecnologia|Tech|Технології",
 "Linux":"Linux|Linux|Linux|Linux|Linux",
 "Homelab":"Ev sunucusu|Homelab|Homelab|Homelab|Домашній сервер",
 "Football":"Futbol|Fútbol|Futebol|Football|Футбол",
 "Basketball":"Basketbol|Baloncesto|Basquete|Basket|Баскетбол",
 "Sports":"Spor|Deportes|Esportes|Sport|Спорт",
 "Films":"Filmler|Películas|Filmes|Films|Фільми",
 "Sneakers":"Sneaker|Zapatillas|Tênis|Sneakers|Кросівки",
 "Watches":"Saatler|Relojes|Relógios|Montres|Годинники",
 "Sets":"Setler|Sets|Sets|Sets|Набори",
 "Design":"Tasarım|Diseño|Design|Design|Дизайн",
 "Sites":"Siteler|Sitios|Sites|Sites|Сайти",
 "Art":"Sanat|Arte|Arte|Art|Мистецтво",
 "References":"Referanslar|Referencias|Referências|Références|Референси",
 "3D":"3D|3D|3D|3D|3D",
 "Renders":"Renderlar|Renders|Renders|Rendus|Рендери",
 "Animation":"Animasyon|Animación|Animação|Animation|Анімація",
 "Motion":"Hareket|Motion|Motion|Motion|Моушн",
 "Film":"Film|Cine|Cinema|Cinéma|Кіно",
 "Edits":"Kurgu|Edición|Edição|Montage|Монтаж",
 "Assets":"Malzeme|Recursos|Recursos|Ressources|Матеріали",
 "Scripts":"Senaryolar|Guiones|Roteiros|Scénarios|Сценарії",
 "Tracks":"Parçalar|Temas|Faixas|Morceaux|Треки",
 "Practice":"Çalışma|Práctica|Prática|Pratique|Практика",
 "Podcast":"Podcast|Podcast|Podcast|Podcast|Подкаст",
 "Stories":"Haberler|Historias|Matérias|Articles|Матеріали",
 "Sources":"Kaynaklar|Fuentes|Fontes|Sources|Джерела",
 "Clients":"Müşteriler|Clientes|Clientes|Clients|Клієнти",
 "Sessions":"Seanslar|Sesiones|Sessões|Séances|Сесії",
 "Manuscripts":"Metinler|Manuscritos|Manuscritos|Manuscrits|Рукописи",
 "Translation":"Çeviri|Traducción|Tradução|Traduction|Переклад",
 "Collections":"Koleksiyonlar|Colecciones|Coleções|Collections|Колекції",
 "Channel":"Kanal|Canal|Canal|Chaîne|Канал",
 "Ideas":"Fikirler|Ideas|Ideias|Idées|Ідеї",
 "Workshop":"Atölye|Taller|Oficina|Atelier|Майстерня",
 "Beauty":"Güzellik|Belleza|Beleza|Beauté|Краса",
 "Salon":"Salon|Salón|Salão|Salon|Салон",
 "Events":"Etkinlikler|Eventos|Eventos|Événements|Події",
 "Acting":"Oyunculuk|Actuación|Atuação|Scène|Акторство",
 "Apps":"Uygulamalar|Apps|Apps|Apps|Застосунки",
 "Models":"Modeller|Modelos|Modelos|Modèles|Моделі",
 "Papers":"Makaleler|Artículos|Artigos|Articles|Статті",
 "Analysis":"Analiz|Análisis|Análise|Analyse|Аналіз",
 "Reports":"Raporlar|Informes|Relatórios|Rapports|Звіти",
 "Infra":"Altyapı|Infra|Infra|Infra|Інфраструктура",
 "IT":"BT|TI|TI|IT|ІТ",
 "Security":"Güvenlik|Seguridad|Segurança|Sécurité|Безпека",
 "Bench":"Tezgah|Banco|Bancada|Établi|Верстак",
 "Datasheets":"Veri sayfaları|Hojas de datos|Datasheets|Fiches techniques|Даташити",
 "Prints":"Baskılar|Impresiones|Impressões|Impressions|Друк",
 "Engineering":"Mühendislik|Ingeniería|Engenharia|Ingénierie|Інженерія",
 "Reference":"Kaynaklar|Referencia|Referência|Référence|Довідка",
 "Lab":"Laboratuvar|Laboratorio|Laboratório|Labo|Лабораторія",
 "Maths":"Matematik|Matemáticas|Matemática|Maths|Математика",
 "Data":"Veri|Datos|Dados|Données|Дані",
 "Clinic":"Klinik|Clínica|Clínica|Cabinet|Клініка",
 "Medicine":"Tıp|Medicina|Medicina|Médecine|Медицина",
 "Revision":"Tekrar|Repaso|Revisão|Révisions|Повторення",
 "Pharmacy":"Eczane|Farmacia|Farmácia|Pharmacie|Аптека",
 "Training":"Antrenman|Entrenamiento|Treino|Entraînement|Тренування",
 "Outdoors":"Açık hava|Aire libre|Ar livre|Plein air|Просто неба",
 "Kitchen":"Mutfak|Cocina|Cozinha|Cuisine|Кухня",
 "Recipes":"Tarifler|Recetas|Receitas|Recettes|Рецепти",
 "Restaurant":"Restoran|Restaurante|Restaurante|Restaurant|Ресторан",
 "Coffee":"Kahve|Café|Café|Café|Кава",
 "Bar":"Bar|Bar|Bar|Bar|Бар",
 "Listings":"İlanlar|Anuncios|Anúncios|Annonces|Оголошення",
 "Cases":"Dosyalar|Casos|Casos|Dossiers|Справи",
 "Markets":"Piyasalar|Mercados|Mercados|Marchés|Ринки",
 "Crypto":"Kripto|Cripto|Cripto|Crypto|Крипто",
 "Hiring":"İşe alım|Selección|Recrutamento|Recrutement|Найм",
 "People":"İnsanlar|Personas|Pessoas|Équipe|Люди",
 "Job search":"İş arama|Empleo|Vagas|Emploi|Пошук роботи",
 "Pipeline":"Satışlar|Ventas|Vendas|Ventes|Продажі",
 "Accounts":"Hesaplar|Cuentas|Contas|Comptes|Клієнти",
 "Support":"Destek|Soporte|Suporte|Support|Підтримка",
 "Product":"Ürün|Producto|Produto|Produit|Продукт",
 "Campaigns":"Kampanyalar|Campañas|Campanhas|Campagnes|Кампанії",
 "Shop":"Mağaza|Tienda|Loja|Boutique|Магазин",
 "Suppliers":"Tedarikçiler|Proveedores|Fornecedores|Fournisseurs|Постачальники",
 "Shipments":"Sevkiyatlar|Envíos|Envios|Expéditions|Відправлення",
 "Languages":"Diller|Idiomas|Idiomas|Langues|Мови",
 "Trips":"Seyahatler|Viajes|Viagens|Voyages|Подорожі",
 "Flying":"Uçuş|Vuelo|Voo|Vol|Польоти",
 "Sky":"Gökyüzü|Cielo|Céu|Ciel|Небо",
 "Nature":"Doğa|Naturaleza|Natureza|Nature|Природа",
 "Garage":"Garaj|Garaje|Garagem|Garage|Гараж",
 "Family":"Aile|Familia|Família|Famille|Родина",
 "Exams":"Sınavlar|Exámenes|Provas|Examens|Іспити"};
for(const [key,row] of Object.entries(SPACES)){const [tr,es,pt,fr,uk]=row.split('|');add[key]||={tr,es,pt,fr,uk};}
const catalog=globalThis.PrismLanguages?.catalog||(typeof module!=='undefined'&&typeof require==='function'?require('./locales.js').catalog:null);if(!catalog)return;for(const [key,value] of Object.entries(add))if(!catalog[key])catalog[key]=value;
if(typeof module!=='undefined'&&module.exports)module.exports=add;})();
