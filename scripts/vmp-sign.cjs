// Widevine VMP signing (0.54.0). Netflix and other studio services only send licences to apps whose Widevine
// "verified media path" signature checks out; castLabs EVS makes that signature. It must run on the packaged app
// before Apple code signing. EVS needs a free castLabs account on this Mac (scripts/mac/evs-setup.command); without
// it the release still builds, Spotify and most sites still play, and this prints why studio services may refuse.
const {execFileSync}=require('node:child_process'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const venv=path.join(os.homedir(),'.prism-evs'),python=fs.existsSync(path.join(venv,'bin','python3'))?path.join(venv,'bin','python3'):'python3';
function sign(dir){if(process.env.PRISM_SKIP_VMP==='1'){console.warn('VMP: skipped (PRISM_SKIP_VMP=1).');return false;}
 try{execFileSync(python,['-c','import castlabs_evs'],{stdio:'ignore'});}catch{console.warn('VMP: castlabs-evs is not installed, so the app is not VMP-signed (run scripts/mac/evs-setup.command once).');return false;}
 try{execFileSync(python,['-m','castlabs_evs.vmp','sign-pkg',dir],{stdio:'inherit'});execFileSync(python,['-m','castlabs_evs.vmp','verify-pkg',dir],{stdio:'inherit'});console.log('VMP: signed '+dir);return true;}
 catch(error){console.warn('VMP: signing failed ('+(error.message||error)+'); the release continues unsigned.');return false;}}
module.exports={sign,python};
if(require.main===module)process.exit(sign(path.resolve(process.argv[2]||'.'))?0:1);
