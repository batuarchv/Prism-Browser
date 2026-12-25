const test=require('node:test'),assert=require('node:assert/strict');const g=require('../src/gmail.cjs');
test('Gmail preview cleans what the Gmail tab reports',()=>{
 const data=g.cleanInbox({messages:[{legacy:'18c2f0a1b2c3d4e5',sender:'  Ada\n Lovelace ',subject:'',snippet:' - Hello there',unread:1,attachment:0},...Array(12).fill({sender:'x'})],unread:3,account:'a@b.c'});
 assert.equal(data.messages.length,8);const m=data.messages[0];assert.equal(m.sender,'Ada Lovelace');assert.equal(m.subject,'(no subject)');assert.equal(m.snippet,'Hello there');assert.equal(m.unread,true);assert.equal(m.attachment,false);
 assert.equal(m.thread,BigInt('0x18c2f0a1b2c3d4e5').toString());assert.equal(data.unread,3);assert.equal(g.cleanInbox({messages:'no'}),null);assert.equal(g.cleanInbox(null),null);
 assert.equal(g.cleanInbox({messages:[{legacy:'../../x',thread:'1; drop'}]}).messages[0].legacy,'');});
test('Gmail preview message text is bounded and opens the right conversation',()=>{
 const msg=g.cleanMessage({thread:'123456789',messages:Array(9).fill({from:'A',text:'x'.repeat(30000)}),stillUnread:true});assert.equal(msg.messages.length,5);assert.equal(msg.messages[0].text.length,20000);assert.equal(msg.stillUnread,true);
 assert.equal(g.threadURL('https://mail.google.com/mail/u/1/#inbox','18c2f0a1b2c3d4e7'),'https://mail.google.com/mail/u/1/#inbox/18c2f0a1b2c3d4e7');
 assert.equal(g.threadURL('https://mail.google.com/','zz'),'https://mail.google.com/mail/u/0/#inbox');assert.equal(g.threadURL('https://evil.example/mail/u/0/','18c2f0a1b2c3d4e7'),'');
 assert.equal(g.threadHex(g.threadDecimal('18c2f0a1b2c3d4e7')),'18c2f0a1b2c3d4e7');});
