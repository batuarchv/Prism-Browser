// Beam as clear as the page behind it allows (batu, 2027-01-02: "Beam still has no see-through background, we were
// aiming for something like Spotlight"). Beam sits on real Liquid Glass, but since 2026-12-26 a wash of the window
// colour lay over all of it, 58% in dark mode and 56% in light, so that white text stayed readable over a white page.
// That wash was sized for the worst page and hid every other one: in the Mac captures Beam was one even grey, with
// about a tenth of the page left in it.
// Now the wash is only as strong as the page behind asks for: none where the glass is readable as it is, and just
// enough to keep the text at 4.5:1 where it is not. What is behind Beam is measured by beam-behind.cjs.
//
// THROUGH: what the glass makes of a page, as grey levels [page, glass], joined by straight lines. "regular" is
// Apple's regular Liquid Glass (Beam's, and Spotlight's); "clear" is the clear style Beam gets when the Liquid Glass
// slider in Settings is below a fifth. Measured on batu's Mac on 2027-01-02 (macOS 27.3.1, twice, the same to the
// decimal) with test/beam-glass-flow.cjs; test/beam-glass-apply.cjs writes its report in here.
// What the measure says: Apple's regular glass looks after the text itself. In dark mode it never gets lighter than
// 93, even over a white page, so Beam needs a wash of at most .08 there; in light mode it never gets darker than 182
// and needs none. The page comes through at about a fifth to two fifths of its contrast, blurred, which is the
// frosted look Spotlight has. Clear glass passes nearly all of the page (and is the same in both modes), so it needs
// a strong wash over a page of the other tone. The rounded clip of Beam's window changes nothing; with another app
// in front the glass is a little darker (28 to 79 in dark mode), and Beam is not in use then.
// (batu's screenshot of 2026-12-26, before the wash, showed a lighter glass: 59 over black, 150 over white, white
// text unreadable on it. The measures of 2027-01-02 could not bring that glass back in any state.)
const THROUGH={
 regular:{dark:[[0,42.1],[32,55.8],[64,66.9],[96,77.1],[128,84.1],[160,90.1],[192,92.1],[224,93.1],[255,93.1]],
  light:[[0,182],[32,191.9],[64,201],[96,210.2],[128,218.2],[160,227.9],[192,235.1],[224,242.1],[255,248.8]]},
 clear:{dark:[[0,33],[32,62.9],[64,92.9],[96,123.2],[128,152.9],[160,183.1],[192,212.9],[224,242.9],[255,252.1]],
  light:[[0,33],[32,62.9],[64,92.9],[96,123.2],[128,152.9],[160,183.1],[192,212.9],[224,242.9],[255,252.1]]}};
// The wash: its grey (beam.css --b-wash-ink) and the most there ever is of it on regular glass, which Beam wears when
// it is told nothing (Increase Contrast).
const WASH={dark:{grey:23.3,most:.58},light:{grey:248.7,most:.56}};
// The lightest glass white text still reads on, and the darkest glass dark text still reads on (test/beam-contrast
// holds beam.css's colours to 4.5:1 at these).
const LIMIT={dark:89,light:177};
// A little more than the sum says, growing in over the first tenth so nothing jumps: the measure of the page is
// coarse, and the page may move on under Beam.
const SLACK=.04;
function through(style,mode,level){const line=(THROUGH[style]||THROUGH.regular)[mode],v=Math.max(0,Math.min(255,Number(level)||0));
 for(let i=1;i<line.length;i++){const [x0,y0]=line[i-1],[x1,y1]=line[i];if(v<=x1||i===line.length-1)return y0+(y1-y0)*(v-x0)/((x1-x0)||1);}return line[0][1];}
// How much wash keeps the glass inside the limit over a page of this grey: none when it already is.
function need(style,mode,level){const g=through(style,mode,level),w=WASH[mode],limit=LIMIT[mode];
 if(mode==='dark')return g<=limit?0:Math.min(1,(g-limit)/(g-w.grey));return g>=limit?0:Math.min(1,(limit-g)/(w.grey-g));}
// seen: {lo,hi}, the darkest and the lightest part of what is behind Beam (beam-behind.cjs). Dark glass is decided by
// the lightest part and light glass by the darkest. Nothing seen: null, and Beam keeps the full wash.
function wash(mode,style,seen){if(mode!=='dark'&&mode!=='light')return null;if(!seen||!Number.isFinite(seen.lo)||!Number.isFinite(seen.hi))return null;
 const a=need(style,mode,mode==='dark'?seen.hi:seen.lo);return a<=0?0:Math.round(Math.min(most(style,mode),a+SLACK*Math.min(1,a/.1))*100)/100;}
// A page Beam has not looked at yet is taken for one with black and white in it, the most any page can ask for.
const ANY={lo:0,hi:255};
// Clear glass lets so much more through that the wash may have to be stronger than on regular glass.
function most(style,mode){return style==='clear'?Math.max(WASH[mode].most,.8):WASH[mode].most;}
// The page light: beam.css lays the page's theme colour over the wash in Beam's top left corner, at most LIGHT of it,
// where the typed words are. It may not take the glass past the limit again. light() says how much of it the glass
// can carry over this page, from 0 (none) to 1 (all): all of it where the colour is on the text's side of the limit
// (a dark colour under white text), and less the closer the washed glass already is to the limit.
const LIGHT=.16;
function light(mode,style,seen,lightGrey){if(mode!=='dark'&&mode!=='light')return 1;const c=Number(lightGrey),a=wash(mode,style,seen);if(!Number.isFinite(c)||a==null)return 1;
 const limit=LIMIT[mode],g=through(style,mode,mode==='dark'?seen.hi:seen.lo),base=g+(WASH[mode].grey-g)*a;
 if(mode==='dark'?c<=limit:c>=limit)return 1;const room=mode==='dark'?limit-base:base-limit;if(room<=0)return 0;
 return Math.floor(Math.min(1,room/Math.abs(c-base)/LIGHT)*100)/100;}
module.exports={THROUGH,WASH,LIMIT,SLACK,LIGHT,ANY,through,need,wash,most,light};
