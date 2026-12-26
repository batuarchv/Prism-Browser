// Sorted downloads (0.71): a finished download moves into a folder inside the download folder, so Downloads stops
// being one long pile. Pictures go to Images, installers to Apps and so on, by file type. When you already made your
// own folders there (Invoices, School, a project), Apple Intelligence on this Mac may pick one of those from the file's
// name, the site and the page title. It can only pick a folder that already exists; it never makes up a new one.
// What you correct teaches Prism: "Move to Folder…" remembers that site's folder, and "Keep in Downloads" stops
// sorting that site's files (user-memory.cjs, filed/folderFor). Private downloads, files saved with "Save As" and
// files still in use stay where they were saved.
const fs=require('node:fs'),path=require('node:path');
const KINDS=[
 ['Images',/\.(jpe?g|png|gif|webp|heic|heif|avif|tiff?|bmp|svg|ico|raw|cr2|cr3|nef|arw|dng|orf|rw2)$/i,/^image\//],
 ['Videos',/\.(mp4|mov|m4v|mkv|webm|avi|wmv|flv|mpe?g|3gp)$/i,/^video\//],
 ['Music',/\.(mp3|wav|aiff?|flac|m4a|ogg|oga|opus|aac|alac|mid|midi|wma)$/i,/^audio\//],
 ['Documents',/\.(pdf|docx?|pages|txt|rtf|md|odt|ods|odp|epub|key|pptx?|xlsx?|numbers|csv|tsv)$/i,/^(application\/pdf|text\/(plain|csv|markdown))/],
 ['Archives',/(\.tar\.(gz|bz2|xz)|\.(zip|rar|7z|tgz|gz|bz2|xz|tar))$/i,/^application\/(zip|x-7z|x-rar|gzip|x-tar)/],
 ['Apps',/\.(dmg|pkg|mpkg|iso|exe|msi|apk|ipa|app)$/i,/^application\/(x-apple-diskimage|vnd\.android)/],
 ['Design',/\.(psd|ai|sketch|fig|xd|indd|afdesign|afphoto|afpub|procreate|ase|aco|blend|c4d|obj|fbx|stl|glb|gltf|usdz|3mf|eps)$/i,null],
 ['Fonts',/\.(ttf|otf|woff2?|ttc|dfont)$/i,/^font\//],
 ['Code',/\.(js|mjs|cjs|ts|tsx|jsx|json|py|swift|rb|go|rs|java|kt|c|cc|cpp|h|hpp|cs|php|sh|zsh|sql|ya?ml|toml|ipynb|html?|css|scss)$/i,null],
];
const KIND_NAMES=KINDS.map(k=>k[0]);
// Folder names in Prism's languages, the way Finder users there would name them.
const NAMES={tr:{Images:'Görseller',Videos:'Videolar',Music:'Müzik',Documents:'Belgeler',Archives:'Arşivler',Apps:'Uygulamalar',Design:'Tasarım',Fonts:'Fontlar',Code:'Kod'},
 es:{Images:'Imágenes',Videos:'Vídeos',Music:'Música',Documents:'Documentos',Archives:'Comprimidos',Apps:'Apps',Design:'Diseño',Fonts:'Fuentes',Code:'Código'},
 pt:{Images:'Imagens',Videos:'Vídeos',Music:'Música',Documents:'Documentos',Archives:'Arquivos',Apps:'Apps',Design:'Design',Fonts:'Tipos de letra',Code:'Código'},
 fr:{Images:'Images',Videos:'Vidéos',Music:'Musique',Documents:'Documents',Archives:'Archives',Apps:'Apps',Design:'Design',Fonts:'Polices',Code:'Code'},
 uk:{Images:'Зображення',Videos:'Відео',Music:'Музика',Documents:'Документи',Archives:'Архіви',Apps:'Програми',Design:'Дизайн',Fonts:'Шрифти',Code:'Код'}};
const folderName=(kind,language='en')=>NAMES[String(language||'').slice(0,2)]?.[kind]||kind;
// Every type folder name in every language, so none of them is ever offered to the AI as one of "your" folders.
const ALL_TYPE_NAMES=[...KIND_NAMES,...Object.values(NAMES).flatMap(Object.values)];
// The type folder for a file, by name first and then by what the site said it is.
function kindOf(name,mime=''){const n=String(name||'');for(const [kind,ext]of KINDS)if(ext.test(n))return kind;const m=String(mime||'').toLowerCase();for(const [kind,,type]of KINDS)if(type&&type.test(m))return kind;return '';}
// Your own folders in the download folder: visible, not Prism's type folders (in any language), at most 40.
async function ownFolders(directory,typeNames=[]){const skip=new Set(typeNames.map(x=>x.toLowerCase()));let entries=[];try{entries=await fs.promises.readdir(directory,{withFileTypes:true});}catch{return [];}
 return entries.filter(e=>e.isDirectory()&&!e.name.startsWith('.')&&!/\.(app|bundle|photoslibrary)$/i.test(e.name)&&!skip.has(e.name.toLowerCase())).map(e=>e.name).sort((a,b)=>a.localeCompare(b)).slice(0,40);}
// A folder name that is safe to use as one path part inside the download folder.
function safeFolder(name){const n=String(name||'').normalize('NFC').replace(/[\x00-\x1f\x7f/\\:*?"<>|]/g,' ').replace(/\s+/g,' ').trim().replace(/^[. ]+|[. ]+$/g,'');return n&&n.length<=60?n:'';}
// Where a file goes: what you taught Prism for this site wins, then Apple Intelligence's pick among your own folders,
// then the type folder. '' means leave it where it is.
async function chooseFolder({record,directory,typeName=k=>k,learned,pick}){const kind=kindOf(record.name,record.mime);
 if(learned!==undefined&&learned!==null){if(learned==='')return {folder:'',why:'kept'};const own=safeFolder(learned);if(own)return {folder:own,why:'learned'};}
 const typeNames=[...ALL_TYPE_NAMES,...KIND_NAMES.map(typeName)];
 if(pick){const own=await ownFolders(directory,typeNames);if(own.length){try{const chosen=safeFolder(await pick({name:record.name,site:record.site||'',title:record.pageTitle||'',kind,folders:own}));const match=own.find(f=>f.toLowerCase()===chosen.toLowerCase());if(match)return {folder:match,why:'ai'};}catch{}}}
 return kind?{folder:safeFolder(typeName(kind))||kind,why:'type'}:{folder:'',why:'unknown'};}
function uniqueIn(directory,name){const ext=require('./download-names.cjs').extension(name),stem=name.slice(0,name.length-ext.length);let target=path.join(directory,name),n=2;while(fs.existsSync(target))target=path.join(directory,`${stem} ${n++}${ext}`);return target;}
// Moves a finished download into folder (inside root). A same-volume link then unlink, so nothing is ever overwritten.
async function moveInto(record,root,folder){if(record.state!=='completed'||!record.path)throw Error('Wait for this download to finish.');
 const info=await fs.promises.lstat(record.path);if(!info.isFile()||info.isSymbolicLink())throw Error('This download is not a regular file.');
 const dir=folder?path.join(root,safeFolder(folder)):root;if(path.relative(root,dir).startsWith('..'))throw Error('Invalid folder.');
 if(path.dirname(record.path)===dir)return record.path;await fs.promises.mkdir(dir,{recursive:true});
 const target=uniqueIn(dir,path.basename(record.path));
 try{await fs.promises.link(record.path,target);await fs.promises.unlink(record.path);}catch(error){if(error.code!=='EXDEV')throw error;await fs.promises.copyFile(record.path,target,fs.constants.COPYFILE_EXCL);await fs.promises.unlink(record.path);}
 record.path=target;record.name=path.basename(target);record.folder=folder?safeFolder(folder):'';return target;}
module.exports={kindOf,ownFolders,chooseFolder,moveInto,safeFolder,folderName,KIND_NAMES};
