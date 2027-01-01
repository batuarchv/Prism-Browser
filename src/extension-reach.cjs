// What an extension may reach through Prism's tab and debugger calls (0.1 Beta), as in Chrome while "Allow access to
// file URLs" is off: web pages and a blank page. Files on this computer, another extension's pages, Prism's own pages
// and the browser as a whole stay out of reach, whichever call asks.
const STORE=/^https:\/\/(chrome\.google\.com\/webstore|chromewebstore\.google\.com\/)/i;
// An address as a string; anything that is not one matches nothing below.
const text=url=>typeof url==='string'?url.trim():'\0';
const web=url=>/^https?:\/\//i.test(url)&&!STORE.test(url);
const blank=url=>url===''||/^about:(blank|srcdoc)(?:[?#]|$)/i.test(url);
// A page a debugger may be attached to, and stay attached to.
function debuggable(url){const u=text(url);return web(u)||blank(u)||/^data:/i.test(u);}
// A frame or worker inside such a page (Target.setAutoAttach). A session for one starts with no address at all;
// until it has one, only commands that get the session ready go through: they run nothing and read nothing.
function inside(url){const u=url==null?'':text(url);return debuggable(u)||/^blob:https?:\/\//i.test(u);}
const setup=method=>/^[A-Za-z]+\.enable$/.test(method)||method==='Runtime.runIfWaitingForDebugger'||method==='Target.setAutoAttach';
// Where tabs.create, tabs.update and windows.create may send a tab: the web, a blank page, or a page of an
// extension that is installed. installed(id) answers for one extension id.
function tabAddress(url,installed=()=>false){const u=text(url);if(/^https?:\/\//i.test(u)||u==='about:blank')return true;
 const m=/^chrome-extension:\/\/([a-p]{32})(?:[/?#]|$)/i.exec(u);return !!m&&!!installed(m[1].toLowerCase());}
// Debugger commands that reach past the tab: other tabs and the browser (whole domains), files (picking them for a
// page, dragging them in, saving downloads somewhere), and every site's cookies and cache at once.
const BEYOND=/^(Browser|Target|SystemInfo|Storage|Tethering|IO|Memory|Tracing|Cast|DeviceAccess|FedCm|PWA|Extensions)\./;
const NOT_ALLOWED=new Set(['DOM.setFileInputFiles','Page.setDownloadBehavior','Network.getAllCookies','Network.clearBrowserCookies','Network.clearBrowserCache']);
// '' when the command may be sent, otherwise the error the extension gets.
function refusal(method,params){const p=params&&typeof params==='object'?params:{};
 if(BEYOND.test(method)&&!/^Target\.(setAutoAttach|getTargetInfo)$/.test(method))return `'${method}' wasn't found`;
 if(NOT_ALLOWED.has(method))return 'Not allowed';
 if(method==='Page.navigate'&&(typeof p.url!=='string'||!p.url.trim()||!debuggable(p.url)))return 'Cannot navigate to this address';
 if(method==='Network.loadNetworkResource'&&!/^https?:\/\//i.test(text(p.url)))return 'Not allowed';
 if(method==='Input.dispatchDragEvent'&&Array.isArray(p.data?.files)&&p.data.files.length)return 'Not allowed';
 return '';}
module.exports={debuggable,inside,setup,tabAddress,refusal};
