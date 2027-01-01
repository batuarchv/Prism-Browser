// Sound that starts by itself (0.1 Beta). A page may start playing, but Prism keeps its tab silent until the person
// clicks or presses a key in it (essentials.cjs holds the tab muted; the page itself is not told, so a video still
// plays and only its sound waits). This file says where nothing is held: sites people open in order to listen, watch
// or be called, a site the person allowed in its site settings, or everywhere when the switch in Settings is off.
// The list is short on purpose: it holds the sites where a silent start would look broken or a call would be missed.
const MEDIA_SITES=['youtube.com','youtube-nocookie.com','netflix.com','spotify.com','twitch.tv','vimeo.com','soundcloud.com','music.apple.com','tv.apple.com','disneyplus.com','primevideo.com','max.com','hulu.com','dailymotion.com','deezer.com','tidal.com','bandcamp.com','mixcloud.com','blutv.com','exxen.com','gain.tv','puhutv.com','tabii.com','trtizle.com',
 'meet.google.com','zoom.us','teams.microsoft.com','teams.live.com','whereby.com','webex.com','discord.com','slack.com','whatsapp.com','messenger.com','telegram.org','chat.google.com','mail.google.com'];
function hostOf(url){try{const u=new URL(url);return /^https?:$/.test(u.protocol)?u.hostname.toLowerCase().replace(/^www\./,''):'';}catch{return '';}}
function mediaSite(url){const host=hostOf(url);return !!host&&MEDIA_SITES.some(site=>host===site||host.endsWith('.'+site));}
// decision: the site's own choice ('allow', 'block', 'ask' for none); on: the switch in Settings.
function maySound({url,on=true,decision='ask'}){if(!hostOf(url))return false;if(decision==='block')return false;if(decision==='allow'||!on)return true;return mediaSite(url);}
module.exports={MEDIA_SITES,mediaSite,maySound,hostOf};
