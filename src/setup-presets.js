// Ready-made setups for the first launch ("What will you use Prism for?"). Each one brings two or three spaces, an
// accent, favorite sites to offer, a few settings and three features worth knowing first. Shared by the setup pages
// (global PrismSetup) and the main process (setup-plan.cjs), so it has no DOM and no Node in it.
// Every string a person can see here is a locale key (English is the key; src/setup-locales.js has the other languages).
// A phrase keeps braces around the word that changes: 'for {designers}' is '{tasarımcılar} için' in Turkish.
(function(root){
 // The 40 space icons, in the order of src/spaces.cjs ICONS (test/setup-presets.test.cjs keeps the two lists equal).
 const ICONS=['person','briefcase','house','star','heart','bolt','leaf','flame','moon','sun','cloud','drop','globe','plane','car','map','book','pencil','code','terminal','flask','palette','camera','film','music','headphones','game','cart','gift','coffee','fork','dumbbell','paw','flower','mountain','wave','rocket','graduation','money','chat'];
 // Theme presets a setup may use as its accent (names from src/theme-presets.js).
 const ACCENTS=['Glacier','Matcha','Dusk','Clay','Rose','Graphite','Aurora','Sunset','Paper','Honey','Midnight'];
 // Sites a setup can offer as favorites. The first twelve are the everyday ones the favorites page always had.
 const site=(title,url,color)=>({title,url,color});
 const SITES={
  youtube:site('YouTube','https://www.youtube.com/','#ff2a2a'),google:site('Google','https://www.google.com/','#4285f4'),gmail:site('Gmail','https://mail.google.com/','#ea4335'),
  whatsapp:site('WhatsApp','https://web.whatsapp.com/','#25d366'),wikipedia:site('Wikipedia','https://www.wikipedia.org/','#636466'),spotify:site('Spotify','https://open.spotify.com/','#1db954'),
  instagram:site('Instagram','https://www.instagram.com/','#d62976'),netflix:site('Netflix','https://www.netflix.com/','#e50914'),maps:site('Maps','https://www.google.com/maps','#34a853'),
  chatgpt:site('ChatGPT','https://chatgpt.com/','#10a37f'),claude:site('Claude','https://claude.ai/','#d97757'),github:site('GitHub','https://github.com/','#24292f'),
  figma:site('Figma','https://www.figma.com/','#a259ff'),pinterest:site('Pinterest','https://www.pinterest.com/','#e60023'),behance:site('Behance','https://www.behance.net/','#1769ff'),
  dribbble:site('Dribbble','https://dribbble.com/','#ea4c89'),arena:site('Are.na','https://www.are.na/','#5c5c5c'),cosmos:site('Cosmos','https://www.cosmos.so/','#1f1f1f'),
  googlefonts:site('Google Fonts','https://fonts.google.com/','#4285f4'),unsplash:site('Unsplash','https://unsplash.com/','#111111'),canva:site('Canva','https://www.canva.com/','#00c4cc'),
  notion:site('Notion','https://www.notion.so/','#2f3437'),docs:site('Google Docs','https://docs.google.com/document/','#4285f4'),sheets:site('Google Sheets','https://docs.google.com/spreadsheets/','#0f9d58'),
  slides:site('Google Slides','https://docs.google.com/presentation/','#f4b400'),drive:site('Google Drive','https://drive.google.com/','#1a73e8'),calendar:site('Google Calendar','https://calendar.google.com/','#1a73e8'),
  classroom:site('Google Classroom','https://classroom.google.com/','#0f9d58'),scholar:site('Google Scholar','https://scholar.google.com/','#4285f4'),translate:site('Google Translate','https://translate.google.com/','#4285f4'),
  khan:site('Khan Academy','https://www.khanacademy.org/','#14bf96'),quizlet:site('Quizlet','https://quizlet.com/','#4255ff'),kahoot:site('Kahoot','https://kahoot.com/','#46178f'),
  duolingo:site('Duolingo','https://www.duolingo.com/','#58cc02'),stackoverflow:site('Stack Overflow','https://stackoverflow.com/','#f48024'),mdn:site('MDN','https://developer.mozilla.org/','#15141a'),
  npm:site('npm','https://www.npmjs.com/','#cb3837'),hackernews:site('Hacker News','https://news.ycombinator.com/','#ff6600'),linear:site('Linear','https://linear.app/','#5e6ad2'),
  x:site('X','https://x.com/','#14171a'),reddit:site('Reddit','https://www.reddit.com/','#ff4500'),linkedin:site('LinkedIn','https://www.linkedin.com/','#0a66c2'),
  twitch:site('Twitch','https://www.twitch.tv/','#9146ff'),discord:site('Discord','https://discord.com/app','#5865f2'),soundcloud:site('SoundCloud','https://soundcloud.com/','#ff5500'),
  bandcamp:site('Bandcamp','https://bandcamp.com/','#1da0c3'),amazon:site('Amazon','https://www.amazon.com/','#ff9900'),outlook:site('Outlook','https://outlook.live.com/mail/','#0078d4'),
  telegram:site('Telegram','https://web.telegram.org/','#229ed9'),pubmed:site('PubMed','https://pubmed.ncbi.nlm.nih.gov/','#326599')};
 // Features a setup can point out. The label is the line shown; command is the shortcut-keys.js id whose key the page
 // may show next to it, accel a fixed menu key. A plan's highlights are always labels from this list, also when Apple
 // Intelligence chose them, so nothing the model writes is ever shown as a feature.
 const feature=(label,command='',accel='')=>({label,command,accel});
 const FEATURES={
  boards:feature('Boards for references and ideas','board'),
  'pick-color':feature('Pick any color from a page','pick-color'),
  'inspect-fonts':feature('See which fonts a page uses','inspect-fonts'),
  'all-images':feature('Every image on a page in one grid','all-images'),
  'device-preview':feature('A page on phone, tablet and desktop side by side','device-preview'),
  inspect:feature('Inspect any page','inspect'),
  'never-sleep':feature('Keep a tab awake while it works','keep-awake'),
  lens:feature('Open a link in Lens without leaving the page','lens-window'),
  'reading-list':feature('Save pages to read later'),
  reader:feature('Read articles without the clutter','reader'),
  translate:feature('Translate a page on this Mac','','CmdOrCtrl+Alt+T'),
  'page-notes':feature('Leave a note on any page','page-note'),
  screenshot:feature('Capture a whole page as one image','screenshot-full'),
  focus:feature('Focus keeps you on what you are making','focus'),
  spectrum:feature('Spectrum shows where your day went'),
  tempo:feature('Find the tempo and key of a song','tempo'),
  'web-panels':feature('Keep a site open in the sidebar','web-panel'),
  beam:feature('Open, find or ask from one box','beam'),
  spaces:feature('Work and life in separate spaces'),
  tidy:feature('Tidy old tabs in one go','tidy'),
  sleeping:feature('Idle tabs sleep to save memory'),
  shield:feature('Ads and trackers blocked from the start'),
  passwords:feature('Passwords checked for leaks')};
 const F=key=>FEATURES[key].label;
 // id 'work' and 'personal' are Prism's two starting spaces: a setup renames them in place, so tabs, sync and every
 // fallback that names them keep working. A space without an id is added. Colour '' is the theme's accent.
 const PURPOSES={
  everyday:{id:'everyday',phrase:'for {every day}',accent:'Glacier',
   spaces:[{id:'personal',name:'Personal',icon:'person',color:''},{id:'work',name:'Work',icon:'briefcase',color:'preset:Graphite'}],
   sites:['youtube','google','gmail','whatsapp','wikipedia','spotify','instagram','netflix'],settings:{},
   highlights:[F('shield'),F('beam'),F('lens')]},
  designers:{id:'designers',phrase:'for {designers}',accent:'Dusk',
   spaces:[{id:'work',name:'Studio',icon:'palette',color:'',making:true},{name:'Inspiration',icon:'star',color:'preset:Rose'},{id:'personal',name:'Personal',icon:'person',color:'preset:Glacier'}],
   sites:['figma','pinterest','behance','dribbble','cosmos','arena','googlefonts','unsplash'],settings:{},
   highlights:[F('boards'),F('pick-color'),F('inspect-fonts')]},
  developers:{id:'developers',phrase:'for {developers}',accent:'Graphite',
   spaces:[{id:'work',name:'Code',icon:'code',color:''},{name:'Docs',icon:'book',color:'preset:Glacier'},{id:'personal',name:'Personal',icon:'person',color:'preset:Matcha'}],
   sites:['github','stackoverflow','mdn','npm','claude','chatgpt','hackernews','youtube'],settings:{sleepMinutes:15},
   highlights:[F('inspect'),F('device-preview'),F('never-sleep')]},
  students:{id:'students',phrase:'for {students}',accent:'Matcha',
   spaces:[{id:'work',name:'School',icon:'graduation',color:''},{name:'Research',icon:'flask',color:'preset:Glacier'},{id:'personal',name:'Personal',icon:'person',color:'preset:Clay'}],
   sites:['docs','scholar','wikipedia','notion','youtube','chatgpt','gmail','spotify'],settings:{archiveAfter:'week'},
   highlights:[F('reading-list'),F('page-notes'),F('translate')]},
  teachers:{id:'teachers',phrase:'for {teachers}',accent:'Clay',
   spaces:[{id:'work',name:'Classes',icon:'book',color:''},{name:'Materials',icon:'pencil',color:'preset:Honey'},{id:'personal',name:'Personal',icon:'person',color:'preset:Glacier'}],
   sites:['classroom','docs','slides','drive','youtube','canva','gmail','wikipedia'],settings:{archiveAfter:'week'},
   highlights:[F('screenshot'),F('reader'),F('web-panels')]}};
 const ORDER=['everyday','designers','developers','students','teachers'];
 const CUSTOM_PHRASE='for {…}';
 // What the empty field of that row shows in turn, as a hint of what can be said there: roles setup-catalog.cjs knows.
 const EXAMPLES=['for {gamers}','for {photographers}','for {music producers}','for {illustrators}','for {streamers}','for {architects}','for {filmmakers}','for {3D artists}','for {lawyers}','for {chefs}'];
 // 'for {designers}' → {before:'for ',word:'designers',after:''}. A phrase without braces is all word.
 function split(phrase){const text=String(phrase??''),m=/^([^{}]*)\{([^{}]*)\}([^{}]*)$/.exec(text);return m?{before:m[1],word:m[2],after:m[3]}:{before:'',word:text,after:''};}
 // The feature behind a highlight line (or a feature key): {key,label,command,accel}, or null.
 function featureOf(value){const v=String(value??'');for(const [key,f] of Object.entries(FEATURES))if(key===v||f.label===v)return {key,...f};return null;}
 // The addresses that share their origin with another site of the list (Google and Maps; Docs, Sheets and Slides).
 function sharedSites(){const urls=Object.values(SITES).map(s=>s.url),count=new Map();for(const u of urls){const o=new URL(u).origin;count.set(o,(count.get(o)||0)+1);}return urls.filter(u=>count.get(new URL(u).origin)>1);}
 const api={ORDER,PURPOSES,CUSTOM_PHRASE,EXAMPLES,SITES,ICONS,ACCENTS,FEATURES,split,featureOf,sharedSites};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PrismSetup=api;
})(globalThis);
