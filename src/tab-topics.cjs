// Organize tabs by topic (0.70). The AI (ai.cjs tabTopics) names groups and says which tabs go in each; this keeps
// what came back honest and turns it into tab groups (tab-groups.cjs tags), in place of the old sort by site.
const G=require('./tab-groups.cjs');
// Every known id once, no unknown ids, no empty or duplicate names; tabs the AI left out go to Other.
function cleanTopics(groups,ids){const known=new Set(ids.map(String)),used=new Set(),out=[];
 for(const g of Array.isArray(groups)?groups:[]){const name=String(g?.name||'').replace(/["“”]/g,'').replace(/\s+/g,' ').trim().slice(0,40);
  const members=[...new Set((Array.isArray(g?.ids)?g.ids:[]).map(String))].filter(id=>known.has(id)&&!used.has(id));if(!name||!members.length)continue;members.forEach(id=>used.add(id));
  const same=out.find(x=>x.name.toLowerCase()===name.toLowerCase());if(same)same.ids.push(...members);else out.push({name,ids:members});}
 const rest=ids.map(String).filter(id=>!used.has(id));if(rest.length){const other=out.find(x=>/^(other|others|diğer|misc)$/i.test(x.name));if(other)other.ids.push(...rest);else out.push({name:'Other',ids:rest});}
 return out;}
const groupable=(t,space)=>(t.space||'personal')===space&&!t.pinned&&!t.favoriteId;
// Groups of two or more become tab groups, in the order the AI gave; single tabs and Other stay loose, after them.
function applyTopics(tabs,space,groups,{makeId}={}){const byId=new Map(tabs.map(t=>[String(t.id),t])),slots=[],order=[];
 tabs.forEach((t,i)=>{if(groupable(t,space))slots.push(i);});
 const loose=[];let n=0;
 for(const g of groups){const members=g.ids.map(id=>byId.get(id)).filter(t=>t&&groupable(t,space));const other=/^(other|others|diğer|misc)$/i.test(g.name);
  if(members.length>=2&&!other){const id=makeId?makeId(n++):'g'+Date.now().toString(36)+(n++).toString(36);for(const t of members){t.group=id;t.groupName=g.name;order.push(t);}}
  else for(const t of members){t.group='';t.groupName='';loose.push(t);}}
 const placed=new Set([...order,...loose]);const leftover=slots.map(i=>tabs[i]).filter(t=>!placed.has(t));
 const sequence=[...order,...loose,...leftover],next=[...tabs];slots.forEach((slot,i)=>{next[slot]=sequence[i];});
 return G.normalize(next);}
module.exports={cleanTopics,applyTopics};
