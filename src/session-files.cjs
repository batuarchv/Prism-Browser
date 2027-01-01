// Browsing sessions never load a file: address (0.1 Beta). Prism's own windows are the only pages that come from
// files, and they live in a session of their own. In a tab, a file: address would let whatever sent the tab there
// show files from this computer to a page that can read them, so every session that holds tabs answers such an
// address with a failure, however the tab was sent.
function refuseFiles(ses){try{ses.protocol.handle('file',()=>Response.error());}catch(error){console.error('file addresses',error?.message||error);}}
module.exports={refuseFiles};
