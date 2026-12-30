'use strict';
// Writes a download piece by piece. A full disk or a folder that went away fails the write that hit it, instead of
// leaving the download waiting for a drain that never comes, or ending Prism with an error nobody listened for.
const fs=require('node:fs'),{once}=require('node:events');
function fileWriter(file,options){const out=fs.createWriteStream(file,options);let failed=null;out.on('error',error=>{failed||=error;});
 return {async write(chunk){if(failed)throw failed;if(!out.write(chunk))await once(out,'drain');},
  async end(){if(failed)throw failed;await new Promise((resolve,reject)=>{out.once('error',reject);out.end(error=>error?reject(error):resolve());});if(failed)throw failed;},
  destroy(){out.destroy();}};}
module.exports={fileWriter};
