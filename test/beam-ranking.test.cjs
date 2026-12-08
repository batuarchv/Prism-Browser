// Beam ranking (0.51): folding, typing slips, initials, learned picks and speed.
const test=require('node:test'),assert=require('node:assert/strict');const {rank,score,remember,learned}=require('../src/command-bar.cjs');
const now=Date.UTC(2026,10,6),h=36e5,d=864e5;
test('accents, Turkish letters and case do not matter',()=>{
 assert.ok(score('istanbul','İstanbul hava durumu')>=100);assert.ok(score('sisli','Şişli Belediyesi')>=100);assert.ok(score('cafe','Café Nero')>=100);assert.ok(score('ISIK','Işık Üniversitesi')>=100);});
test('a slip of one letter still finds the page, below a clean match',()=>{
 const slip=score('gihtub','GitHub'),swap=score('youtbe','YouTube'),clean=score('github','GitHub');
 assert.ok(slip>0,'swapped letters');assert.ok(swap>0,'missing letter');assert.ok(clean>slip);assert.equal(score('xqzv','GitHub'),0);});
test('word initials and loose letters match, weaker than word starts',()=>{
 assert.ok(score('gd','Google Docs')>0);assert.ok(score('gdoc','Google Docs')>0);assert.ok(score('docs','Google Docs')>score('gdoc','Google Docs'));});
test('every typed word has to match, in any order',()=>{
 assert.ok(score('review pull','Pull requests · review')>0);assert.equal(score('review banana','Pull requests · review'),0);
 assert.ok(score('pull requests','Pull requests · review')>score('requests pull','Pull requests · review'));});
test('Beam learns which row you pick for what you type',()=>{
 const rows=[{id:'history:https://mail.google.com/',kind:'history',title:'Inbox',detail:'https://mail.google.com/',visits:3,visitedAt:now-5*d},{id:'history:https://mailchimp.com/',kind:'history',title:'Mailchimp',detail:'https://mailchimp.com/',visits:8,visitedAt:now-2*d}];
 const go={id:'go',kind:'go',title:'Search for “mail”',icon:'search'};
 assert.equal(rank('mail',[go,...rows],9,now)[0].id,'history:https://mailchimp.com/','first time: the site whose name starts with it');
 let picks=remember(null,'mail','mail.google.com',now-h);picks=remember(picks,'mail','mail.google.com',now);
 assert.ok(learned(picks,'mail','mail.google.com',now)>learned(picks,'mail','mailchimp.com',now));
 const out=rank('mail',[go,...rows],9,now,picks);assert.equal(out[0].id,'history:https://mail.google.com/','picked twice: it completes, so Return opens it');assert.equal(out[0].completion,true);
 assert.equal(rank('ma',[go,...rows],9,now,picks).find(r=>r.kind==='history').id,'history:https://mail.google.com/','fewer letters still lean to it');});
test('picks stay small',()=>{let picks=null;for(let i=0;i<600;i++)picks=remember(picks,'q'+i,'k',now+i);assert.ok(Object.keys(picks).length<=400);
 for(let i=0;i<9;i++)picks=remember(picks,'same','k'+i,now+1000+i);assert.equal(Object.keys(picks.same).length,5);});
test('ranking 2,000 history rows stays fast',()=>{const rows=[];for(let i=0;i<2000;i++)rows.push({id:'history:'+i,kind:'history',title:`Page ${i} about topic ${i%37} and more words here`,detail:`https://site${i%300}.example.com/path/${i}/article-${i}`,visits:i%9+1,visitedAt:now-i*h});
 rank('warm',rows,9,now);const t0=process.hrtime.bigint();for(const q of ['s','si','sit','site','site1','topic 3','artcle','xyz','page 12'])rank(q,rows,9,now);const ms=Number(process.hrtime.bigint()-t0)/1e6/9;
 assert.ok(ms<25,'ms per query '+ms.toFixed(1));console.log('ms per query',ms.toFixed(2));});
