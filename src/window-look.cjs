// Windows and Linux (Windows build, 0.50): borderless surfaces (Beam, Lens, Picture in Picture, the save-password panel) are
// transparent on the Mac so Liquid Glass shows through. Elsewhere there is no glass, and a transparent window would
// show the desktop and could not be resized on Windows, so they get a solid window in the theme's colour instead.
function windowLook({dark,video=false}={}){
 if(process.platform==='darwin')return {transparent:true,backgroundColor:'#00000000'};
 let night=dark;if(night===undefined)try{night=!!require('electron').nativeTheme?.shouldUseDarkColors;}catch{night=false;}
 return {backgroundColor:video?'#000000':night?'#1f1f1f':'#f6f6f7'};}
// Clear canvas (0.70.2). Found with Beam on batu's Mac (beam-glass-diag-flow): a borderless window made transparent at
// creation still got an opaque canvas behind its page (#121212 in dark mode), so the glass or vibrancy under it never
// showed and the panel looked black. Setting the transparent background again once the page has loaded, on the window
// and its content view (as the popovers' view gets it), keeps it clear. The main window needs it too: without it the sidebar was a
// grey veil over #121212 instead of over the glass. Mac only; again after every load.
function clearCanvas(win){if(process.platform!=='darwin'||!win||win.isDestroyed?.())return ()=>{};
 const clear=()=>{if(win.isDestroyed())return;try{win.setBackgroundColor('#00000000');}catch{}try{win.contentView?.setBackgroundColor?.('#00000000');}catch{}};
 try{win.webContents.on('did-finish-load',clear);}catch{}clear();return clear;}
module.exports={windowLook,clearCanvas};
