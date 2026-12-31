// Split view strings (0.1 Beta, three or four pages). Like polish-locales.js it only fills in missing keys, in the window
// (after locales.js) and in main.cjs (required once).
(function(){const add={
"Show two to four tabs at once.":{"tr":"İki ile dört sekmeyi aynı anda göster.","es":"Muestra de dos a cuatro pestañas a la vez.","pt":"Mostre de duas a quatro abas ao mesmo tempo.","fr":"Affichez de deux à quatre onglets à la fois.","uk":"Показуйте від двох до чотирьох вкладок одночасно."},
"Three columns":{"tr":"Üç sütun","es":"Tres columnas","pt":"Três colunas","fr":"Trois colonnes","uk":"Три стовпці"},
"Grid of four":{"tr":"Dörtlü ızgara","es":"Cuadrícula de cuatro","pt":"Grade de quatro","fr":"Grille de quatre","uk":"Сітка з чотирьох"},
"Third page":{"tr":"Üçüncü sayfa","es":"Tercera página","pt":"Terceira página","fr":"Troisième page","uk":"Третя сторінка"},
"Fourth page":{"tr":"Dördüncü sayfa","es":"Cuarta página","pt":"Quarta página","fr":"Quatrième page","uk":"Четверта сторінка"},
"Add to Split View":{"tr":"Bölünmüş Görünüme Ekle","es":"Añadir a la vista dividida","pt":"Adicionar à tela dividida","fr":"Ajouter à la vue partagée","uk":"Додати до розділеного вигляду"},
"Show Group Side by Side":{"tr":"Grubu Yan Yana Göster","es":"Mostrar el grupo lado a lado","pt":"Mostrar o grupo lado a lado","fr":"Afficher le groupe côte à côte","uk":"Показати групу поруч"},
"Side by Side":{"tr":"Yan Yana","es":"Lado a lado","pt":"Lado a lado","fr":"Côte à côte","uk":"Поруч"},
"Top and Bottom":{"tr":"Üst ve Alt","es":"Arriba y abajo","pt":"Em cima e embaixo","fr":"Haut et bas","uk":"Згори і знизу"},
"Three Columns":{"tr":"Üç Sütun","es":"Tres columnas","pt":"Três colunas","fr":"Trois colonnes","uk":"Три стовпці"},
"Four Columns":{"tr":"Dört Sütun","es":"Cuatro columnas","pt":"Quatro colunas","fr":"Quatre colonnes","uk":"Чотири стовпці"},
"Three Rows":{"tr":"Üç Satır","es":"Tres filas","pt":"Três linhas","fr":"Trois lignes","uk":"Три рядки"},
"Grid":{"tr":"Izgara","es":"Cuadrícula","pt":"Grade","fr":"Grille","uk":"Сітка"},
"One Large, Two Stacked":{"tr":"Bir Büyük, İki Üst Üste","es":"Una grande, dos apiladas","pt":"Uma grande, duas empilhadas","fr":"Une grande, deux empilées","uk":"Одна велика, дві одна над одною"},
"One Large, Three Stacked":{"tr":"Bir Büyük, Üç Üst Üste","es":"Una grande, tres apiladas","pt":"Uma grande, três empilhadas","fr":"Une grande, trois empilées","uk":"Одна велика, три одна над одною"},
"Even Sizes":{"tr":"Eşit Boyutlar","es":"Igualar tamaños","pt":"Igualar tamanhos","fr":"Tailles égales","uk":"Однакові розміри"},
"Move Pages Around":{"tr":"Sayfaları Kaydır","es":"Rotar las páginas","pt":"Girar as páginas","fr":"Faire tourner les pages","uk":"Переставити сторінки"},
"Swap Pages":{"tr":"Sayfaların Yerini Değiştir","es":"Intercambiar páginas","pt":"Trocar páginas","fr":"Échanger les pages","uk":"Поміняти сторінки"},
"End Split View":{"tr":"Bölünmüş Görünümü Bitir","es":"Terminar la vista dividida","pt":"Encerrar a tela dividida","fr":"Quitter la vue partagée","uk":"Завершити розділений вигляд"},
"Change split layout":{"tr":"Düzeni değiştir","es":"Cambiar la disposición","pt":"Mudar a disposição","fr":"Changer la disposition","uk":"Змінити розкладку"},
"Swap panes":{"tr":"Yerlerini değiştir","es":"Intercambiar","pt":"Trocar","fr":"Échanger","uk":"Поміняти місцями"},
"Resize split panes":{"tr":"Sayfaları yeniden boyutlandır","es":"Cambiar el tamaño","pt":"Redimensionar","fr":"Redimensionner","uk":"Змінити розмір"},
"Show here":{"tr":"Burada göster","es":"Mostrar aquí","pt":"Mostrar aqui","fr":"Afficher ici","uk":"Показати тут"},
"Open on the left":{"tr":"Solda aç","es":"Abrir a la izquierda","pt":"Abrir à esquerda","fr":"Ouvrir à gauche","uk":"Відкрити ліворуч"},
"Open on the right":{"tr":"Sağda aç","es":"Abrir a la derecha","pt":"Abrir à direita","fr":"Ouvrir à droite","uk":"Відкрити праворуч"},
"Open on top":{"tr":"Üstte aç","es":"Abrir arriba","pt":"Abrir em cima","fr":"Ouvrir en haut","uk":"Відкрити згори"},
"Open below":{"tr":"Altta aç","es":"Abrir abajo","pt":"Abrir embaixo","fr":"Ouvrir en bas","uk":"Відкрити знизу"},
"Split view shows up to four pages.":{"tr":"Bölünmüş görünüm en fazla dört sayfa gösterir.","es":"La vista dividida muestra hasta cuatro páginas.","pt":"A tela dividida mostra até quatro páginas.","fr":"La vue partagée affiche jusqu’à quatre pages.","uk":"Розділений вигляд показує до чотирьох сторінок."},
"Choose two to four open pages.":{"tr":"İki ile dört arasında açık sayfa seç.","es":"Elige de dos a cuatro páginas abiertas.","pt":"Escolha de duas a quatro páginas abertas.","fr":"Choisissez de deux à quatre pages ouvertes.","uk":"Виберіть від двох до чотирьох відкритих сторінок."}
};
const catalog=globalThis.PrismLanguages?.catalog||(typeof module!=='undefined'&&typeof require==='function'?require('./locales.js').catalog:null);if(!catalog)return;for(const [key,value] of Object.entries(add))if(!catalog[key])catalog[key]=value;
if(typeof module!=='undefined'&&module.exports)module.exports=add;})();
