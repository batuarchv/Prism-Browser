// electron-chrome-web-store checks that a downloaded extension names the right id, but never checks its signature. This adds
// the check to the library's parseCrx, which every install and update goes through: the key that makes up the
// extension's id must have signed the whole file. The old CRX2 format, which Chrome no longer takes, is refused.
const MARK='/* Prism: CRX signature */';
const CHECK=`${MARK}
    const prismSize = Buffer.alloc(4);
    prismSize.writeUInt32LE(crxFileHeader.signed_header_data.length);
    const prismKey = keyProof.public_key && require("node:crypto").createPublicKey({ key: Buffer.from(keyProof.public_key), format: "der", type: "spki" });
    const prismSigned = Buffer.concat([Buffer.from("CRX3 SignedData\\0"), prismSize, Buffer.from(crxFileHeader.signed_header_data), contents]);
    if (!prismKey || !keyProof.signature || !require("node:crypto").verify("sha256", prismSigned, prismKey, Buffer.from(keyProof.signature))) {
      throw new Error("Invalid CRX signature");
    }
    `;
function patch(source){
 if(source.includes(MARK))return source;
 for(const anchor of ['extensionId = declaredCrxId;','if (version === 2) {'])if(source.split(anchor).length!==2)throw Error('Review the CRX signature patch after the electron-chrome-web-store upgrade.');
 return source.replace('if (version === 2) {',()=>'if (version !== 3) throw new Error("Unsupported CRX version");\n  if (version === 2) {').replace('extensionId = declaredCrxId;',()=>CHECK+'extensionId = declaredCrxId;');}
module.exports={patch};
