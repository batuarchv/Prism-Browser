// Puts the glass table a Mac measured (test/beam-glass-flow.cjs, its report.json) into src/beam-glass.cjs:
//   node test/beam-glass-apply.cjs <report.json> [<beam-glass.cjs>]
// The report's "through" holds, for regular and clear glass in dark and light, what the glass made of pages from
// black to white as [page grey, glass grey]. All four lines must be there and whole, or nothing is written.
const fs=require('node:fs'),path=require('node:path');
const STYLES=['regular','clear'],MODES=['dark','light'];
function tables(report){const out={};
 for(const style of STYLES){out[style]={};for(const mode of MODES){const line=report?.through?.[style]?.[mode];
  if(!Array.isArray(line)||line.length<5)throw Error(`no ${style} ${mode} line in the report`);
  const points=line.map(([page,glass])=>[Math.round(Number(page)),Math.round(Number(glass)*10)/10]);
  if(points.some(([p,g])=>!Number.isFinite(p)||!Number.isFinite(g)||p<0||p>255||g<0||g>255))throw Error(`${style} ${mode}: a grey is out of range`);
  if(points[0][0]!==0||points.at(-1)[0]!==255)throw Error(`${style} ${mode}: the line does not run from black to white`);
  if(points.some((p,i)=>i&&p[0]<=points[i-1][0]))throw Error(`${style} ${mode}: the pages are not in order`);
  out[style][mode]=points;}}
 return out;}
function write(source,t){const start=source.indexOf('const THROUGH={'),end=source.indexOf('}};',start);if(start<0||end<0)throw Error('no THROUGH table in the file');
 const line=style=>` ${style}:{${MODES.map(mode=>`${mode}:${JSON.stringify(t[style][mode])}`).join(',\n  ')}}`;
 return source.slice(0,start)+'const THROUGH={\n'+STYLES.map(line).join(',\n')+source.slice(end+1);}
module.exports={tables,write};
if(require.main===module){const [from,to=path.join(__dirname,'..','src','beam-glass.cjs')]=process.argv.slice(2);
 try{if(!from)throw Error('which report.json?');const t=tables(JSON.parse(fs.readFileSync(from,'utf8'))),before=fs.readFileSync(to,'utf8'),after=write(before,t);
  if(after!==before)fs.writeFileSync(to,after);console.log('BEAM_GLASS_TABLE '+(after===before?'already in':'written to')+' '+path.basename(to));
 }catch(error){console.log('BEAM_GLASS_TABLE not written: '+error.message);process.exit(1);}}
