// Widevine VMP signing (0.54.0). Netflix and other studio services only send licences to apps whose Widevine
// "verified media path" signature checks out; castLabs EVS makes that signature. It must run on the packaged app
// before Apple code signing. EVS needs a free castLabs account on this Mac (scripts/mac/evs-setup.command); without
// it the release still builds, Spotify and most sites still play, and this prints why studio services may refuse.
const {execFileSync}=require('node:child_process'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const venv=path.join(os.homedir(),'.prism-evs'),python=fs.existsSync(path.join(venv,'bin','python3'))?path.join(venv,'bin','python3'):'python3';
// 2026-12-15: every release since 0.54.0 shipped unsigned because this only warned, so Netflix and Spotify refused
// Prism. A release now stops unless the app is VMP-signed; PRISM_SKIP_VMP=1 still builds an unsigned test copy.
function fail(why){throw Error('VMP: '+why+'. Netflix and Spotify will not play without it; set PRISM_SKIP_VMP=1 to build anyway.');}
function sign(dir){if(process.env.PRISM_SKIP_VMP==='1'){console.warn('VMP: skipped (PRISM_SKIP_VMP=1).');return false;}
 try{execFileSync(python,['-c','import castlabs_evs'],{stdio:'ignore'});}catch{fail('castlabs-evs is not installed (run scripts/mac/evs-setup.command once)');return false;}
 try{execFileSync(python,['-m','castlabs_evs.vmp','sign-pkg',dir],{stdio:'inherit'});execFileSync(python,['-m','castlabs_evs.vmp','verify-pkg',dir],{stdio:'inherit'});console.log('VMP: signed '+dir);return true;}
 catch(error){fail('signing failed ('+(error.message||error)+')');return false;}}
module.exports={sign,python};
if(require.main===module)process.exit(sign(path.resolve(process.argv[2]||'.'))?0:1);
