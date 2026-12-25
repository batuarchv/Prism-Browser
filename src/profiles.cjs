// Profiles (0.70): a space can use its own profile, with its own cookies, sign-ins and site data, so two Google
// accounts (work and personal) can stay signed in side by side. Several spaces can share one profile, so a profile is
// also a group of spaces. Profiles only show where a space is created or customized (spaces-ui.js), never in the
// sidebar or the tab strip.
//
// The main profile is built in and has no entry here: it is the session every space used before 0.70
// ('persist:prism'), so spaces that never chose a profile keep their sign-ins and data. Each other profile is
// { id: 'p-…', name } in settings.profiles and lives in its own partition, 'persist:profile-<id>'.
const MAX_PROFILES=12,ID=/^p-[a-z0-9]{4,16}$/;
const name=value=>String(value??'').replace(/\s+/g,' ').trim().slice(0,32);
function normalizeProfiles(list){const out=[],ids=new Set();
 for(const item of Array.isArray(list)?list:[]){if(!item||typeof item!=='object'||!ID.test(item.id)||ids.has(item.id))continue;ids.add(item.id);out.push({id:item.id,name:name(item.name)||'Profile'});if(out.length>=MAX_PROFILES)break;}
 return out;}
// Spaces whose profile no longer exists go back to the main profile.
function cleanSpaces(spaces,profiles){const ids=new Set(profiles.map(p=>p.id));return spaces.map(s=>s.profile&&!ids.has(s.profile)?(({profile,...rest})=>rest)(s):s);}
function nextName(profiles){for(let n=profiles.length+1;;n++)if(!profiles.some(p=>p.name==='Profile '+n))return 'Profile '+n;}
function addProfile(profiles,input={},random=()=>Math.random().toString(36).slice(2,10)){
 if(profiles.length>=MAX_PROFILES)throw Error(`You can have up to ${MAX_PROFILES} profiles.`);
 let id;do id='p-'+random();while(!ID.test(id)||profiles.some(p=>p.id===id));
 const created={id,name:name(input.name)||nextName(profiles)};return {profiles:[...profiles,created],profile:created};}
function renameProfile(profiles,id,value){if(!profiles.some(p=>p.id===id))throw Error('That profile no longer exists.');const n=name(value);return n?profiles.map(p=>p.id===id?{...p,name:n}:p):profiles;}
function removeProfile(profiles,spaces,id){if(!profiles.some(p=>p.id===id))throw Error('That profile no longer exists.');const next=profiles.filter(p=>p.id!==id);return {profiles:next,spaces:cleanSpaces(spaces,next)};}
// The partition a space's tabs open in. smoke keeps test runs apart from real data.
function partitionFor(profileId,{main,smoke=false}){return profileId&&ID.test(profileId)?(smoke?'persist:smoke-profile-':'persist:profile-')+profileId:main;}
const profileOf=(spaces,spaceId)=>spaces.find(s=>s.id===spaceId)?.profile||'';
// Partition folders (userData/Partitions/profile-<id>) of profiles that were deleted; removed at the next launch,
// once no page can still be using them.
function staleFolders(names,profiles){const ids=new Set(profiles.map(p=>p.id));return names.filter(n=>/^profile-p-[a-z0-9]{4,16}$/.test(n)&&!ids.has(n.slice(8)));}
module.exports={MAX_PROFILES,ID,normalizeProfiles,cleanSpaces,addProfile,renameProfile,removeProfile,partitionFor,profileOf,staleFolders,nextName};
