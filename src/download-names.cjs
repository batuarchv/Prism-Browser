const fs=require('node:fs'),path=require('node:path');
function extension(name){return /\.tar\.(gz|bz2|xz)$/i.exec(name)?.[0]||path.extname(name);}
function safeName(proposed,original){const ext=extension(original);let stem=String(proposed||'').normalize('NFC').replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069/\\:*?"<>|]/g,' ').replace(/\s+/g,' ').trim().replace(/^[. ]+|[. ]+$/g,'');if(ext&&stem.toLowerCase().endsWith(ext.toLowerCase()))stem=stem.slice(0,-ext.length);stem=stem.replace(/\.[a-z0-9]{1,8}$/i,'').trim();if(!stem)throw Error('No usable filename was suggested.');return [...stem].slice(0,100).join('')+ext;}
async function renameDownload(record,name){
 if(record.state!=='completed'||!record.path)throw Error('Wait for this download to finish.');
 if(name!==path.basename(name)||safeName(name,record.name)!==name)throw Error('Invalid filename.');
 const old=record.path,info=await fs.promises.lstat(old);if(!info.isFile()||info.isSymbolicLink())throw Error('This download is not a regular file.');
 const target=path.join(path.dirname(old),name);if(target===old)return;
 // A same-directory hard link fails if a target exists, avoiding rename's overwrite behavior.
 await fs.promises.link(old,target);try{await fs.promises.unlink(old);}catch(error){await fs.promises.unlink(target).catch(()=>{});throw error;}
 record.previousName=record.name;record.name=name;record.path=target;
}
// Automatic renaming (0.70) leaves a name that already says what the file is ("Electron 45 Release Notes.pdf") and
// renames the ones that don't: camera and scanner numbers, download (3), hashes and ids, "document", "file", "export".
function looksGeneric(name){const stem=String(name||'').slice(0,String(name||'').length-extension(String(name||'')).length).trim().toLowerCase();
 if(!stem)return true;
 const words=stem.replace(/\(\d+\)$/,'').split(/[\s._\-+]+/).filter(Boolean);
 const generic=/^(download|downloads|file|files|document|doc|untitled|unknown|image|img|photo|pic|picture|video|vid|audio|scan|scanned|attachment|export|exported|output|data|report|invoice|fatura|belge|dosya|indir|resim|new|copy|final|temp|tmp|blob|media|content|default|view|getfile|get|show|open|print|preview|screenshot|ekran|resmi|whatsapp|telegram|signal|at|de|the|of)$/;
 const noise=w=>/^\d+$/.test(w)||/^[0-9a-f]{3,}$/.test(w)&&/\d/.test(w)||/^(?=.*\d)[a-z0-9]{10,}$/.test(w)||/^(img|dsc|dscn|pxl|vid|mvimg|wa|scan|screenshot)\d*$/.test(w)||generic.test(w)||w.length<2;
 const meaningful=words.filter(w=>!noise(w));
 // A UUID or a long run of letters and digits with no words at all.
 if(!meaningful.length)return true;
 // One leftover word next to camera numbers or ids ("IMG_2041 final") still says little.
 return meaningful.length===1&&words.length>=3&&words.filter(noise).length>=2;}
module.exports={safeName,renameDownload,extension,looksGeneric};
