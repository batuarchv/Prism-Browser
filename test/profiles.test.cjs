const test=require('node:test'),assert=require('node:assert/strict');
const P=require('../src/profiles.cjs'),spaces=require('../src/spaces.cjs'),{normalizeSettings}=require('../src/settings.cjs');
test('spaces saved before profiles keep the main profile (persist:prism)',()=>{
 const s=normalizeSettings({spaces:[{id:'personal',name:'Personal',icon:'person',color:''},{id:'work',name:'Work',icon:'briefcase',color:''}]});
 assert.deepEqual(s.profiles,[]);assert.ok(s.spaces.every(x=>!('profile' in x)));
 for(const sp of s.spaces)assert.equal(P.partitionFor(P.profileOf(s.spaces,sp.id),{main:'persist:prism'}),'persist:prism');});
test('a space keeps its profile; unknown or deleted profiles fall back to main',()=>{
 const s=normalizeSettings({profiles:[{id:'p-work1',name:' Work  Google '},{id:'bad'},{id:'p-work1',name:'dup'}],spaces:[{id:'personal',name:'P',icon:'person'},{id:'work',name:'W',icon:'briefcase',profile:'p-work1'},{id:'s-x',name:'X',profile:'p-gone1'}]});
 assert.deepEqual(s.profiles,[{id:'p-work1',name:'Work Google'}]);
 assert.equal(s.spaces.find(x=>x.id==='work').profile,'p-work1');assert.ok(!('profile' in s.spaces.find(x=>x.id==='s-x')));
 assert.equal(P.partitionFor('p-work1',{main:'persist:prism'}),'persist:profile-p-work1');
 assert.equal(P.partitionFor('p-work1',{main:'persist:smoke',smoke:true}),'persist:smoke-profile-p-work1');
 assert.equal(P.partitionFor('../x',{main:'persist:prism'}),'persist:prism');});
test('add, rename and remove profiles; spaces go back to main',()=>{
 let n=0;const random=()=>'abcd'+(++n);
 let {profiles,profile}=P.addProfile([],{name:''},random);assert.equal(profile.name,'Profile 1');assert.match(profile.id,P.ID);
 profiles=P.renameProfile(profiles,profile.id,'  Work ');assert.equal(profiles[0].name,'Work');
 assert.equal(P.renameProfile(profiles,profile.id,'   ')[0].name,'Work');
 let list=spaces.updateSpace(spaces.normalizeSpaces([]),'work',{profile:profile.id});assert.equal(list[1].profile,profile.id);
 assert.equal(spaces.updateSpace(list,'work',{name:'Job'})[1].profile,profile.id);
 assert.ok(!('profile' in spaces.updateSpace(list,'work',{profile:''})[1]));
 const added=spaces.addSpace(list,{name:'Side',profile:profile.id},random);assert.equal(added.space.profile,profile.id);
 const r=P.removeProfile(profiles,added.spaces,profile.id);assert.deepEqual(r.profiles,[]);assert.ok(r.spaces.every(s=>!s.profile));
 assert.throws(()=>P.removeProfile([],[],'p-none1'),/no longer exists/);
 while(profiles.length<P.MAX_PROFILES)profiles=P.addProfile(profiles,{},random).profiles;assert.throws(()=>P.addProfile(profiles,{},random),/up to 12/);});
test('only folders of deleted profiles are cleaned up',()=>{
 assert.deepEqual(P.staleFolders(['prism','smoke','profile-p-keep1','profile-p-gone1','profile-x','private-1'],[{id:'p-keep1',name:'K'}]),['profile-p-gone1']);});
