function gmailURL(value){try{const u=new URL(value);return u.protocol==='https:'&&u.hostname==='mail.google.com'&&(!u.port)&&(/^(?:\/|\/mail(?:\/.*)?)$/.test(u.pathname));}catch{return false;}}
// Gmail preview (0.69). The open Gmail tab tells Prism what its inbox shows (page-preload.cjs watches the list and
// reports it, at most about once a second, never polling the network), so hovering the favorite answers at once, also
// while Gmail sits in a hidden or sleeping tab. Prism used to ask the page when hovered, and on the Mac a hidden tab
// never answered, so the preview stayed empty unless Gmail was the visible tab. A message is read in the preview from
// Gmail's plain print view, as text only: no images or tracking pixels load, and the mail is not opened in Gmail.
// Everything here is kept in memory only, never written to disk.
const text=(value,max)=>String(value??'').replace(/\s+/g,' ').trim().slice(0,max);
const hexThread=value=>/^[0-9a-f]{8,20}$/i.test(String(value||''))?String(value).toLowerCase():'';
const decThread=value=>/^\d{6,25}$/.test(String(value||''))?String(value):'';
function threadDecimal(hex){hex=hexThread(hex);if(!hex)return '';try{return BigInt('0x'+hex).toString();}catch{return '';}}
function threadHex(dec){dec=decThread(dec);if(!dec)return '';try{return BigInt(dec).toString(16);}catch{return '';}}
function cleanRow(m){if(!m||typeof m!=='object')return null;const dec=decThread(m.thread)||threadDecimal(m.legacy),hex=hexThread(m.legacy)||threadHex(dec);
 return {thread:dec,legacy:hex,sender:text(m.sender,120)||'Unknown sender',email:text(m.email,200),subject:text(m.subject,200)||'(no subject)',snippet:text(m.snippet,240).replace(/^[-–]\s*/,''),time:text(m.time,40),date:text(m.date,80),unread:!!m.unread,attachment:!!m.attachment,starred:!!m.starred};}
function cleanInbox(value){if(!value||typeof value!=='object'||!Array.isArray(value.messages))return null;
 return {messages:value.messages.slice(0,8).map(cleanRow).filter(Boolean),unread:Number.isInteger(value.unread)&&value.unread>=0?Math.min(value.unread,999999):null,account:text(value.account,200),label:text(value.label,60)||'Inbox',at:Date.now()};}
function cleanMessage(value){if(!value||typeof value!=='object')return null;const messages=Array.isArray(value.messages)?value.messages.slice(-5).map(m=>({from:text(m?.from,160)||'Unknown sender',email:text(m?.email,200),date:text(m?.date,80),text:String(m?.text??'').replace(/\r/g,'').replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n').trim().slice(0,20000)})):[];
 return {thread:decThread(value.thread)||threadDecimal(value.legacy),subject:text(value.subject,300),messages,count:Number.isInteger(value.count)?Math.max(0,Math.min(value.count,500)):messages.length,stillUnread:value.stillUnread===true,markedRead:value.markedRead===true,error:text(value.error,200)};}
// Gmail opens a conversation from its address: #inbox/<legacy thread id>.
function threadURL(base,legacy){try{const u=new URL(base);if(!gmailURL(u.href))return '';if(!/^\/mail\/u\/\d+\/?$/.test(u.pathname))u.pathname='/mail/u/0/';const hex=hexThread(legacy);u.search='';u.hash=hex?'inbox/'+hex:'inbox';return u.href;}catch{return '';}}
module.exports={gmailURL,cleanInbox,cleanMessage,threadDecimal,threadHex,threadURL};
