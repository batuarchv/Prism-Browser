const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),os=require('os'),path=require('path');
const {convert,createRates,parseNumber,validRates}=require('../src/convert.cjs'),{rank}=require('../src/command-bar.cjs');
const snapshot=require('../src/rates-snapshot.json');
// Fixed rates, so the tests do not move when the build refreshes the bundled snapshot.
const fixed={date:'2025-11-14',rates:{USD:1,EUR:.86,GBP:.76,JPY:154.5,CNY:7.1,TRY:42.3,DKK:6.43,SEK:9.47,NOK:10.1,ISK:126.5,CHF:.795,CAD:1.4,AUD:1.53,INR:88.7,PKR:281,KRW:1460,PLN:3.65,PHP:59,GEL:2.7,PEN:3.38,RON:4.37,BRL:5.3,MXN:18.4,ZAR:17.3,HKD:7.77,SGD:1.3}};
const now=Date.parse('2026-11-14T21:44:00Z'),rates={...fixed,stale:false};
const tr=q=>convert(q,{country:'TR',locale:'tr-TR',language:'en',rates,timeZone:'Europe/Istanbul',now});
const us=q=>convert(q,{country:'US',locale:'en-US',language:'en',rates,timeZone:'America/New_York',now});
const titles=rows=>rows.map(r=>r.title);

test('numbers: decimal comma, thousands, both separators',()=>{
 for(const [text,v] of [['26,59',26.59],['1.500',1500],['1,500',1500],['1.234,56',1234.56],['1,234.56',1234.56],['1 234',1234],['0,500',.5],['1,5',1.5],['-5',-5],['3',3]])assert.equal(parseNumber(text),v,text);
 for(const text of ['1,2,3','1.23.4','12 34'])assert.equal(parseNumber(text),null,text);});

test('kr. lists every krone; ISK only for whole amounts; region currency and dollars',()=>{
 const rows=tr('26,59 kr.');assert.deepEqual(rows.map(r=>r.detail.split(' · ')[1]),['Danish Krone','Swedish Krona','Norwegian Krone']);
 assert.match(rows[0].title,/^₺[\d.,]+ · \$[\d.,]+$/);assert.match(rows[0].copy,/^\d+,\d\d$/);
 assert.equal(tr('300 kr').length,4);
 // A Swede sees SEK first.
 assert.match(convert('100 kr',{country:'SE',locale:'sv-SE',rates,timeZone:'Europe/Stockholm',now})[0].detail,/Swedish/);});

test('currency forms: symbols, codes, words, targets, pairs, suffixes',()=>{
 assert.match(tr('$40')[0].title,/^₺1\.692,00$/);
 assert.match(us('€5')[0].title,/^\$5\.81$/);
 assert.match(us('100 eur to gbp')[0].title,/^£88\.37$/);assert.equal(us('100 eur to gbp').length,1);
 assert.match(us('usd try')[0].title,/TRY|₺/);
 assert.match(us('5k usd')[0].detail,/5,000/);
 assert.equal(us('50 TL')[0].detail.split(' · ')[1],'Turkish Lira');
 assert.equal(tr('100 dollars in lira').length,1);
 // Stale or bundled rates say so.
 assert.match(convert('10 usd',{country:'TR',locale:'en',rates:{...fixed,stale:true},timeZone:'Europe/Istanbul',now})[0].title,/^≈ /);});

test('height and length go to the other system',()=>{
 for(const q of ["5'10",'5’10”','5′10″','5 ft 10 in','5ft10'])assert.equal(us(q)[0].title,'178 cm',q);
 assert.equal(us('178 cm')[0].title,'5′ 10″');assert.equal(us('178 cm')[0].copy,'5′10″');
 assert.equal(us('178 cm to ft')[0].title,'5′ 10″');
 assert.equal(us('10 in')[0].title,'25.4 cm');assert.equal(us('10 in cm')[0].title,'25.4 cm');
 assert.equal(us('5 km')[0].title,'3.11 mi');assert.equal(us('10 km in miles')[0].title,'6.21 mi');
 assert.equal(tr('5 km')[0].title,'3,11 mi');});

test('weight, temperature, volume, speed',()=>{
 assert.equal(us('2 kg')[0].title,'4.41 lb');assert.equal(us('8 oz')[0].title,'227 g');
 assert.equal(us('70f')[0].title,'21.1°C');assert.equal(us('20 °C')[0].title,'68°F');assert.equal(us('-5c')[0].title,'23°F');
 assert.equal(us('500 ml')[0].title,'16.9 fl oz');assert.equal(us('1 gal')[0].title,'3.79 L');
 assert.equal(us('100 km/h')[0].title,'62.1 mph');assert.equal(us('60 mph')[0].title,'96.6 km/h');
 // "pounds" is money and weight.
 assert.equal(us('100 pounds').length,2);});

test('time zones: a time somewhere in your time, and the time in a place',()=>{
 assert.equal(tr('3pm est')[0].title,'23:00');assert.match(tr('3pm est')[0].detail,/EST/);
 assert.equal(tr('15:00 london')[0].title,'18:00');
 assert.equal(tr('time in tokyo')[0].title,'06:44');assert.match(tr('tokyo time')[0].detail,/6 h ahead/);
 assert.match(tr('new york time')[0].title,/^16:44/);});

test('supervisor review cases (0.55)',()=>{
 assert.equal(us('42.195 km')[0].title,'26.2 mi');assert.match(us('42.195 km')[0].detail,/^42\.195 km/);
 assert.equal(us('2.375 l')[0].title,'80.3 fl oz');
 for(const q of ['5 in to cm','10 in in cm','5 ft 10 in to cm'])assert.match(us(q)[0]?.title||'',/ cm$/,q);
 for(const q of ['100 usd t','100 usd to','100 usd to e'])assert.equal(us(q).length,1,q);
 assert.equal(us('1 dl')[0].title,'3.38 fl oz');assert.equal(us('300 kelvin')[0].title,'26.9°C');assert.equal(us('40 f to k')[0].title,'278 K');
 assert.deepEqual(us('100 usd to cm'),[]);assert.equal(us('5 pounds to kg').length,1);assert.equal(us('100 eur gbp').length,1);
 assert.match(tr('time in sf')[0].detail,/Los Angeles/);assert.ok(tr('time in kolkata').length);
 assert.match(convert('$40',{country:'CA',locale:'en-CA',rates,timeZone:'America/Toronto',now})[0].title,/^US\$/);
 assert.match(tr('time in tokyo')[0].title,/^06:44/);});

test('the time zone decides the region when the Mac says United States',()=>{
 const rows=convert('26,59 kr.',{country:'US',locale:'en-US',rates,timeZone:'Europe/Istanbul',now});assert.match(rows[0].title,/^₺/);assert.match(rows[0].title,/\$/);
 assert.match(convert('$40',{country:'US',locale:'en-US',rates,timeZone:'America/New_York',now})[0].title,/^€/);});

test('ordinary searches never convert',()=>{
 for(const q of ['5g','3m','rs6','rs 6','fr 24','gel pen','try php','wake time','easter time','9.11 new york','noon tokyo','100 kr in kr'])assert.deepEqual(tr(q),[],q);
 for(const q of ['github','3 in 1 printer','iphone 15','2024 in review','10 best movies','the time machine','100','kr','tokyo'])assert.deepEqual(tr(q),[],q);});

test('conversion rows rank above search and are never learned picks',()=>{
 const rows=[...tr('26,59 kr.').map(({copy,currency,...r})=>r),{id:'go',kind:'go',title:'Search',icon:'search'},{id:'tab:1',kind:'tab',title:'26,59 kr receipt',detail:'https://x.dk'}];
 const ranked=rank('26,59 kr.',rows);assert.equal(ranked[0].kind,'convert');assert.equal(ranked[3].kind,'go');});

test('rates: snapshot first, fetched once, cached, offline fallback',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'rates-')),file=path.join(dir,'r.json');let calls=0,changed=0,clock=now;
 const body={result:'success',time_last_update_unix:now/1000,rates:{...snapshot.rates,TRY:50}};
 const store=createRates({file,snapshot,now:()=>clock,changed:()=>changed++,fetch:async()=>{calls++;return {ok:true,json:async()=>body};}});
 assert.equal(store.get().stale,true);assert.equal(store.get().rates.TRY,snapshot.rates.TRY);
 await store.refresh();assert.equal(calls,1);assert.equal(changed,1);assert.equal(store.get().rates.TRY,50);assert.equal(store.get().stale,false);
 await store.refresh();assert.equal(calls,1,'not again within 12 hours');
 const again=createRates({file,snapshot,now:()=>clock,fetch:async()=>{throw new Error('offline');}});assert.equal(again.get().rates.TRY,50,'read from the cache file');
 clock+=13*36e5;const failed=await again.refresh();assert.equal(failed,false);assert.equal(again.get().rates.TRY,50);
 assert.ok(validRates(snapshot));});
