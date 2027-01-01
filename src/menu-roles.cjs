// macOS supplies some menu items itself (Cut, Minimize, Quit Prism…). Prism's menu gives those only a role, and the
// system then names them in English whatever language Prism is set to: a Turkish menu bar read "Düzen → Redo". Here each
// one gets its name in Prism's language, in the words macOS uses for it. In English the item is left to the system.
const LANGUAGES=['tr','es','pt','fr','uk'];
const NAMES={
 about:['Prism Hakkında','Acerca de Prism','Acerca do Prism','À propos de Prism','Про Prism'],
 hide:['Prism’i Gizle','Ocultar Prism','Ocultar o Prism','Masquer Prism','Сховати Prism'],
 hideothers:['Diğerlerini Gizle','Ocultar otros','Ocultar outras','Masquer les autres','Сховати решту'],
 unhide:['Tümünü Göster','Mostrar todo','Mostrar tudo','Tout afficher','Показати всі'],
 quit:['Prism’den Çık','Salir de Prism','Sair do Prism','Quitter Prism','Завершити Prism'],
 redo:['Yinele','Rehacer','Refazer','Rétablir','Повторити'],
 cut:['Kes','Cortar','Cortar','Couper','Вирізати'],
 copy:['Kopyala','Copiar','Copiar','Copier','Копіювати'],
 paste:['Yapıştır','Pegar','Colar','Coller','Вставити'],
 pasteandmatchstyle:['Yapıştır ve Stili Eşleştir','Pegar con el mismo estilo','Colar com o mesmo estilo','Coller et adapter le style','Вставити з тим самим стилем'],
 delete:['Sil','Eliminar','Eliminar','Supprimer','Видалити'],
 selectall:['Tümünü Seç','Seleccionar todo','Selecionar tudo','Tout sélectionner','Вибрати все'],
 togglefullscreen:['Tam Ekran','Pantalla completa','Ecrã completo','Plein écran','На весь екран'],
 minimize:['Küçült','Minimizar','Minimizar','Réduire','Згорнути'],
 // The window's Zoom, not the page's: macOS has its own word for it in each language.
 zoom:['Büyüt','Zoom','Zoom','Réduire/agrandir','Оптимізувати'],
 front:['Tümünü Öne Getir','Traer todo al frente','Passar tudo para a frente','Tout ramener au premier plan','Усі на передній план']
};
// The name to give a role-only item, as {label} to spread into it; {} in English or for a role macOS names well itself.
function name(role,language){const row=NAMES[String(role||'').toLowerCase()],i=LANGUAGES.indexOf(language);return row&&i>=0?{label:row[i]}:{};}
module.exports={NAMES,LANGUAGES,name};
