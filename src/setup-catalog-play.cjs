// Field knowledge for the first launch, part 1: games, streaming, and what people follow for fun (setup-catalog.cjs
// reads this). A site line is: key | name | address | colour | what people in the field use it for. The last part is
// only ever read by Apple Intelligence on this Mac; no one sees it. A field's sites are in the order people in that
// field would miss them: the ones everybody knows first where they really are the daily ones, then the ones only
// people in the field know. Checked in January 2027; scripts/check-setup-sites.cjs asks every address again.
exports.sites=`
steam | Steam | store.steampowered.com | #1b2838 | PC game store and library
steamdb | SteamDB | steamdb.info | #10161d | Steam price history, player counts and sales
isthereanydeal | IsThereAnyDeal | isthereanydeal.com | #046eb2 | game prices compared across stores
ggdeals | GG.deals | gg.deals | #8a4fff | game price comparison and key shops
howlongtobeat | HowLongToBeat | howlongtobeat.com | #287fc2 | how long a game takes to finish
protondb | ProtonDB | www.protondb.com | #f50057 | how games run on Steam Deck and Linux
pcgamingwiki | PCGamingWiki | www.pcgamingwiki.com | #556db3 | fixes and settings for PC games
nexusmods | Nexus Mods | www.nexusmods.com | #da8e35 | game mods
opencritic | OpenCritic | opencritic.com | #fc430a | game review scores
metacritic | Metacritic | www.metacritic.com | #ffbd3f | review scores for games and films
epicgames | Epic Games Store | store.epicgames.com | #2f2d2e | game store with free weekly games
gog | GOG | www.gog.com | #86328a | DRM-free game store
backloggd | Backloggd | backloggd.com | #ea377a | log and rate the games you played
geforcenow | GeForce NOW | play.geforcenow.com | #76b900 | cloud gaming in the browser
xboxcloud | Xbox Cloud Gaming | www.xbox.com/play | #107c10 | Xbox games in the browser
humble | Humble Bundle | www.humblebundle.com | #cc2929 | game bundles
dekudeals | Deku Deals | www.dekudeals.com | #e4000f | console game price tracker
psnprofiles | PSNProfiles | psnprofiles.com | #2a5caa | PlayStation trophy tracking and guides
trueachievements | TrueAchievements | www.trueachievements.com | #3fa34d | Xbox achievement tracking
retroachievements | RetroAchievements | retroachievements.org | #cc9900 | achievements for retro games
ign | IGN | www.ign.com | #bf1313 | game news, reviews and guides
eurogamer | Eurogamer | www.eurogamer.net | #0e8ac8 | game news and reviews
gamefaqs | GameFAQs | gamefaqs.gamespot.com | #2b4d80 | walkthroughs and message boards
resetera | ResetEra | www.resetera.com | #7847b5 | gaming forum
liquipedia | Liquipedia | liquipedia.net | #0b3a66 | esports wiki: teams, brackets, results
hltv | HLTV | www.hltv.org | #2b6ea4 | Counter-Strike matches, rankings and stats
vlr | VLR.gg | www.vlr.gg | #c13b45 | Valorant esports matches and stats
thespike | THESPIKE.GG | www.thespike.gg | #f0503c | Valorant esports news and stats
valoplant | ValoPlant | valoplant.gg | #16a085 | Valorant strategy planner and lineups
playvalorant | VALORANT | playvalorant.com | #ff4655 | official Valorant site and patch notes
opgg | OP.GG | op.gg | #5383e8 | League of Legends stats and builds
ugg | U.GG | u.gg | #3273fa | League of Legends builds and tier lists
lolalytics | LoLalytics | lolalytics.com | #d8a021 | League of Legends champion statistics
leagueofgraphs | League of Graphs | www.leagueofgraphs.com | #2f6fb5 | League of Legends rankings and stats
mobalytics | Mobalytics | mobalytics.gg | #7c5cff | builds and coaching for Riot games
lolesports | LoL Esports | lolesports.com | #0bc6e3 | watch pro League of Legends
metatft | MetaTFT | www.metatft.com | #e5a50a | Teamfight Tactics comps and stats
trackergg | Tracker Network | tracker.gg | #e2262a | player stats for Valorant, Apex, Fortnite and more
faceit | FACEIT | www.faceit.com | #ff5500 | competitive matchmaking and leagues
leetify | Leetify | leetify.com | #f84982 | Counter-Strike match analysis
csstats | CSStats | csstats.gg | #3a7bd5 | Counter-Strike player stats
csnades | CSNADES | csnades.gg | #f2a900 | Counter-Strike grenade lineups
refrag | Refrag | refrag.gg | #5b5bd6 | Counter-Strike practice servers
csfloat | CSFloat | csfloat.com | #2d7df6 | Counter-Strike skin market
pricempire | Pricempire | pricempire.com | #1f6feb | skin prices across markets
prosettings | ProSettings | prosettings.net | #e63946 | settings and gear of pro players
startgg | start.gg | www.start.gg | #2e75ba | tournament brackets and sign-ups
dotabuff | Dotabuff | www.dotabuff.com | #ed3b1c | Dota 2 stats
opendota | OpenDota | www.opendota.com | #1a73b5 | open Dota 2 match data
stratz | STRATZ | stratz.com | #1ba0a0 | Dota 2 analytics
dota2protracker | Dota2ProTracker | dota2protracker.com | #b03a2e | builds of pro Dota 2 players
overbuff | Overbuff | www.overbuff.com | #f79c17 | Overwatch stats
apexstatus | Apex Legends Status | apexlegendsstatus.com | #cd3333 | Apex Legends stats, map rotation, servers
fortnitegg | Fortnite.GG | fortnite.gg | #7d3cf8 | Fortnite item shop, map and creative maps
fortnitetracker | Fortnite Tracker | fortnitetracker.com | #2a9df4 | Fortnite player stats
fnbr | FNBR.co | fnbr.co | #2c3e50 | Fortnite cosmetics
escharts | Esports Charts | escharts.com | #e83f5b | esports viewership numbers
aimlabs | Aim Lab | aimlabs.com | #00b4d8 | aim training
wowhead | Wowhead | www.wowhead.com | #a71a19 | World of Warcraft database and guides
warcraftlogs | Warcraft Logs | www.warcraftlogs.com | #c69b3a | raid logs and rankings
raiderio | Raider.IO | raider.io | #f2a900 | Mythic+ and raid rankings
icyveins | Icy Veins | www.icy-veins.com | #1f7fc4 | class guides for Blizzard games
maxroll | Maxroll | maxroll.gg | #e0532d | build guides for Diablo, Path of Exile, Last Epoch
poeninja | poe.ninja | poe.ninja | #b8863b | Path of Exile economy and builds
poetrade | Path of Exile Trade | www.pathofexile.com/trade | #af6025 | official Path of Exile trade site
curseforge | CurseForge | www.curseforge.com | #f16436 | mods and addons
fflogs | FF Logs | www.fflogs.com | #c0392b | Final Fantasy XIV raid logs
garlandtools | Garland Tools | garlandtools.org | #3d7ea6 | Final Fantasy XIV item and crafting database
universalis | Universalis | universalis.app | #4a90d9 | Final Fantasy XIV market prices
etro | Etro | etro.gg | #7a5cc7 | Final Fantasy XIV gear sets
osrswiki | OSRS Wiki | oldschool.runescape.wiki | #b79d7e | Old School RuneScape wiki
lightgg | light.gg | www.light.gg | #4887ba | Destiny 2 weapons and rolls
dim | Destiny Item Manager | app.destinyitemmanager.com | #f37423 | manage Destiny 2 gear
hoyolab | HoYoLAB | www.hoyolab.com | #4a6cf7 | community and tools for HoYoverse games
prydwen | Prydwen | www.prydwen.gg | #009eec | guides and tier lists for gacha games
paimonmoe | Paimon.moe | paimon.moe | #4e7cff | Genshin Impact wish and planning tools
enka | Enka.Network | enka.network | #d4a24c | character showcase for HoYoverse games
kqm | KQM | keqingmains.com | #6c4ab6 | Genshin Impact theorycrafting guides
minecraftwiki | Minecraft Wiki | minecraft.wiki | #3c8527 | the community Minecraft wiki
modrinth | Modrinth | modrinth.com | #1bd96a | Minecraft mods, shaders and resource packs
planetminecraft | Planet Minecraft | www.planetminecraft.com | #3a6ea5 | Minecraft maps, skins and servers
namemc | NameMC | namemc.com | #2d2d2d | Minecraft skins and name history
chunkbase | Chunk Base | www.chunkbase.com | #4c9a2a | Minecraft seed maps and finders
aternos | Aternos | aternos.org | #2d8ceb | free Minecraft servers
skindex | The Skindex | www.minecraftskins.com | #7fb238 | Minecraft skins and skin editor
spigotmc | SpigotMC | www.spigotmc.org | #ed8106 | Minecraft server plugins
papermc | PaperMC | papermc.io | #444444 | Minecraft server software
roblox | Roblox | www.roblox.com | #335fff | play and make Roblox games
robloxcreate | Roblox Creator Hub | create.roblox.com | #335fff | make and publish Roblox experiences
robloxforum | Roblox DevForum | devforum.roblox.com | #e2231a | Roblox developer forum
rolimons | Rolimon's | www.rolimons.com | #5b8def | Roblox item values and trading
lichess | Lichess | lichess.org | #262421 | free open chess: play, puzzles, studies
chesscom | Chess.com | www.chess.com | #81b64c | play chess, puzzles and lessons
chessable | Chessable | www.chessable.com | #2563eb | chess opening courses with spaced repetition
chesstempo | Chess Tempo | chesstempo.com | #8b5a2b | chess tactics training
chessresults | Chess-Results | chess-results.com | #1b5e20 | chess tournament pairings and results
chess2700 | 2700chess | 2700chess.com | #b71c1c | live top chess ratings
fide | FIDE Ratings | ratings.fide.com | #1d3f72 | official chess ratings
chessgames | Chessgames | www.chessgames.com | #6d4c41 | chess game database
openingtree | OpeningTree | www.openingtree.com | #388e3c | chess opening preparation from real games
chessbase | ChessBase | en.chessbase.com | #c62828 | chess news
serebii | Serebii | www.serebii.net | #4a8f3c | Pokémon news and game data
bulbapedia | Bulbapedia | bulbapedia.bulbagarden.net | #78c850 | Pokémon encyclopedia
smogon | Smogon | www.smogon.com | #4a5a9a | competitive Pokémon strategy
showdown | Pokémon Showdown | pokemonshowdown.com | #6688aa | Pokémon battle simulator
pokemondb | Pokémon Database | pokemondb.net | #e3350d | Pokémon stats and guides
pikalytics | Pikalytics | www.pikalytics.com | #f5c518 | competitive Pokémon usage stats
limitlesstcg | Limitless TCG | limitlesstcg.com | #2b6cb0 | Pokémon card decks and tournaments
scryfall | Scryfall | scryfall.com | #634496 | Magic: The Gathering card search
moxfield | Moxfield | moxfield.com | #d4557a | Magic deck builder
edhrec | EDHREC | edhrec.com | #3a9d5d | Commander deck recommendations
mtggoldfish | MTGGoldfish | www.mtggoldfish.com | #f6a800 | Magic metagame and prices
seventeenlands | 17Lands | www.17lands.com | #2e7d32 | Magic draft data
tcgplayer | TCGplayer | www.tcgplayer.com | #0835db | trading card marketplace
cardmarket | Cardmarket | www.cardmarket.com | #012169 | trading card marketplace in Europe
ygoprodeck | YGOPRODeck | ygoprodeck.com | #7b1fa2 | Yu-Gi-Oh! cards and decks
masterduelmeta | Master Duel Meta | www.masterduelmeta.com | #1565c0 | Yu-Gi-Oh! Master Duel decks and tiers
hsreplay | HSReplay | hsreplay.net | #315376 | Hearthstone deck stats
pricecharting | PriceCharting | www.pricecharting.com | #1b75bb | prices for games and collectible cards
dndbeyond | D&D Beyond | www.dndbeyond.com | #e40712 | D&D rules and character sheets
roll20 | Roll20 | roll20.net | #e10085 | virtual tabletop
foundryvtt | Foundry VTT | foundryvtt.com | #ff6400 | virtual tabletop you host yourself
owlbear | Owlbear Rodeo | www.owlbear.rodeo | #bb99ff | simple virtual tabletop
bgg | BoardGameGeek | boardgamegeek.com | #ff5100 | board game database and forums
bga | Board Game Arena | boardgamearena.com | #4871b6 | play board games online
drivethrurpg | DriveThruRPG | www.drivethrurpg.com | #b5121b | tabletop RPG books
koboldplus | Kobold+ Fight Club | koboldplus.club | #8d6e63 | D&D encounter builder
donjon | donjon | donjon.bin.sh | #5d4037 | RPG generators
inkarnate | Inkarnate | inkarnate.com | #c89b3c | fantasy map maker
worldanvil | World Anvil | www.worldanvil.com | #8e1b1b | worldbuilding wiki for campaigns and novels
aonprd | Archives of Nethys | 2e.aonprd.com | #5e0000 | official Pathfinder rules reference
speedruncom | Speedrun.com | www.speedrun.com | #f0c03e | speedrun leaderboards
therun | therun.gg | therun.gg | #27a11b | live speedrun stats
livesplit | LiveSplit | livesplit.org | #2a2a2a | speedrun timer
gdq | Games Done Quick | gamesdonequick.com | #00aeef | speedrun marathons
oengus | Oengus | oengus.io | #ff7a00 | speedrun marathon schedules
iracing | iRacing | www.iracing.com | #21409a | online sim racing
garage61 | Garage 61 | garage61.net | #e53935 | sim racing telemetry and lap data
overtake | OverTake | www.overtake.gg | #ff6b00 | sim racing mods and news
tradingpaints | Trading Paints | www.tradingpaints.com | #1976d2 | custom car paints for iRacing
coachdave | Coach Dave Academy | coachdaveacademy.com | #f9a825 | sim racing setups and coaching
lfm | Low Fuel Motorsport | lowfuelmotorsport.com | #ff7f00 | ranked sim racing leagues
fmscout | FM Scout | www.fmscout.com | #1d7a46 | Football Manager wonderkids, tactics, tools
sortitoutsi | Sortitoutsi | sortitoutsi.net | #3b5998 | Football Manager graphics and data updates
fminside | FMInside | fminside.net | #6a1b9a | Football Manager player database
fmarena | FM-Arena | fm-arena.com | #c2185b | Football Manager tactic testing
sigames | SI Community | community.sports-interactive.com | #6c2d91 | official Football Manager forums
futbin | FUTBIN | www.futbin.com | #1a73e8 | EA FC Ultimate Team prices and squads
futgg | FUT.GG | www.fut.gg | #00c16e | EA FC Ultimate Team players and evolutions
sofifa | SoFIFA | sofifa.com | #3c8d40 | EA FC player ratings for career mode
eafcwebapp | EA FC Web App | www.ea.com/ea-sports-fc/ultimate-team/web-app | #1e1e1e | manage your Ultimate Team
twitchdash | Twitch Dashboard | dashboard.twitch.tv | #9146ff | stream manager and channel analytics
streamelements | StreamElements | streamelements.com | #4a3aff | overlays, chat bot and tipping
streamlabs | Streamlabs | streamlabs.com | #31c3a2 | overlays, alerts and donations
youtubestudio | YouTube Studio | studio.youtube.com | #ff0033 | channel analytics, uploads and comments
kick | Kick | kick.com | #53fc18 | live streaming
sullygnome | SullyGnome | sullygnome.com | #5d9c59 | Twitch statistics
twitchtracker | TwitchTracker | twitchtracker.com | #6441a5 | Twitch channel and game stats
streamscharts | Streams Charts | streamscharts.com | #fb2f5e | live streaming analytics
nightbot | Nightbot | nightbot.tv | #2b3a4a | chat bot for streams
seventv | 7TV | 7tv.app | #29b6f6 | emotes for stream chat
betterttv | BetterTTV | betterttv.com | #d50014 | emotes and chat features for Twitch
obs | OBS Studio | obsproject.com | #302e31 | streaming software, plugins and forum
streamerbot | Streamer.bot | streamer.bot | #7c4dff | stream automation
vdoninja | VDO.Ninja | vdo.ninja | #5865f2 | bring remote guests and cameras into OBS
restream | Restream | restream.io | #ff5a1f | stream to several platforms at once
streamladder | StreamLadder | streamladder.com | #6d28d9 | turn stream clips into vertical videos
nerdordie | Nerd or Die | nerdordie.com | #ff3d6e | stream overlays
streambeats | StreamBeats | www.streambeats.com | #00c2a8 | free music safe for streams
throne | Throne | throne.com | #6c47ff | wishlists for creators
booth | BOOTH | booth.pm | #fc4d50 | avatars and assets for VTubers
vroidhub | VRoid Hub | hub.vroid.com | #ffa12b | 3D avatars
vgen | VGen | vgen.co | #b8ff26 | art commissions for VTubers and creators
live2d | Live2D | www.live2d.com | #ff6e2d | 2D avatar rigging
holodex | Holodex | holodex.net | #f06292 | VTuber streams and clips tracker
itch | itch.io | itch.io | #fa5c5c | indie games, game jams and assets
unitydocs | Unity Docs | docs.unity.com | #222c37 | Unity manual and scripting reference
unityassets | Unity Asset Store | assetstore.unity.com | #222c37 | assets and tools for Unity
unitydiscussions | Unity Discussions | discussions.unity.com | #222c37 | Unity developer forum
unrealdocs | Unreal Engine Docs | dev.epicgames.com/documentation | #0e1128 | Unreal Engine documentation and tutorials
godotdocs | Godot Docs | docs.godotengine.org | #478cbf | Godot engine documentation
fab | Fab | www.fab.com | #101014 | Epic's asset marketplace with Megascans
steamworks | Steamworks | partner.steamgames.com | #1b2838 | publish and manage a game on Steam
kenney | Kenney | kenney.nl | #43a5e0 | free game assets
opengameart | OpenGameArt | opengameart.org | #4b6b2f | free game art and sounds
quaternius | Quaternius | quaternius.com | #f2994a | free low-poly 3D models
mixamo | Mixamo | www.mixamo.com | #f7b500 | free character animations and rigging
freesound | Freesound | freesound.org | #fc5a2b | free sound effects library
sonniss | Sonniss GameAudioGDC | sonniss.com/gameaudiogdc | #e64a19 | free pro sound effect bundles
shadertoy | Shadertoy | www.shadertoy.com | #e85d2c | shaders to study and share
bookofshaders | The Book of Shaders | thebookofshaders.com | #222222 | learn fragment shaders
gamedeveloper | Game Developer | www.gamedeveloper.com | #c8102e | game industry news and postmortems
gamesindustry | GamesIndustry.biz | www.gamesindustry.biz | #e4002b | business news of the games industry
howtomarketagame | How To Market A Game | howtomarketagame.com | #f4b400 | Steam marketing advice for indie games
gamalytic | Gamalytic | gamalytic.com | #3b82f6 | Steam sales estimates and market data
gdcvault | GDC Vault | gdcvault.com | #d32f2f | talks from the Game Developers Conference
redblob | Red Blob Games | www.redblobgames.com | #c0392b | interactive guides to game algorithms
ldjam | Ludum Dare | ldjam.com | #ee5533 | game jam
lospec | Lospec | lospec.com | #6a3cc7 | pixel art palettes and tutorials
piskel | Piskel | www.piskelapp.com | #ffd700 | free online sprite editor
myanimelist | MyAnimeList | myanimelist.net | #2e51a2 | anime and manga tracking
anilist | AniList | anilist.co | #02a9ff | anime and manga tracking
crunchyroll | Crunchyroll | www.crunchyroll.com | #f47521 | anime streaming
livechart | LiveChart.me | www.livechart.me | #3b97fc | anime season charts and air times
anichart | AniChart | anichart.net | #1e88e5 | anime season charts
ann | Anime News Network | www.animenewsnetwork.com | #2d50a7 | anime news
mangaplus | MANGA Plus | mangaplus.shueisha.co.jp | #c1272d | official free manga chapters
mangaupdates | MangaUpdates | www.mangaupdates.com | #ff9800 | manga releases and series database
anidb | AniDB | anidb.net | #003399 | anime database
animeplanet | Anime-Planet | www.anime-planet.com | #f0574b | anime recommendations and lists
animeschedule | AnimeSchedule | animeschedule.net | #8e44ad | weekly anime air times
webtoon | WEBTOON | www.webtoons.com | #00d564 | web comics
viz | VIZ | www.viz.com | #e60012 | official manga and anime
vndb | VNDB | vndb.org | #3a4f6a | visual novel database
pcpartpicker | PCPartPicker | pcpartpicker.com | #eda920 | plan a PC build and compare prices
rtings | RTINGS | www.rtings.com | #d9261c | measured reviews of monitors, TVs, headphones
gamersnexus | Gamers Nexus | gamersnexus.net | #1a1a1a | in-depth PC hardware testing
techpowerup | TechPowerUp | www.techpowerup.com | #c8102e | hardware reviews, GPU database, drivers
tomshardware | Tom's Hardware | www.tomshardware.com | #d6001c | PC hardware news and benchmarks
videocardz | VideoCardz | videocardz.com | #c8102e | graphics card news and leaks
notebookcheck | Notebookcheck | www.notebookcheck.net | #a4161a | laptop reviews and benchmarks
blurbusters | Blur Busters | blurbusters.com | #0b5ed7 | display motion tests
cpubenchmark | PassMark | www.cpubenchmark.net | #1f5fa8 | CPU benchmark charts
donanimhaber | DonanımHaber | www.donanimhaber.com | #e2001a | Turkish tech news and the biggest hardware forum
technopat | Technopat | www.technopat.net | #d32f2f | Turkish tech forum and PC advice
epey | Epey | www.epey.com | #f57c00 | compare specs and prices in Turkey
akakce | Akakçe | www.akakce.com | #ff6f00 | price comparison in Turkey
incehesap | İnceHesap | www.incehesap.com | #e53935 | Turkish PC parts shop and build advice
theverge | The Verge | www.theverge.com | #5200ff | tech news
arstechnica | Ars Technica | arstechnica.com | #ff4e00 | in-depth tech news
techmeme | Techmeme | www.techmeme.com | #2b5fa5 | the day's tech headlines in one page
gsmarena | GSMArena | www.gsmarena.com | #d50000 | phone specs and reviews
macrumors | MacRumors | www.macrumors.com | #a30000 | Apple news and buyer's guide
wirecutter | Wirecutter | www.nytimes.com/wirecutter | #2a7de1 | product recommendations
producthunt | Product Hunt | www.producthunt.com | #da552f | new products every day
webtekno | Webtekno | www.webtekno.com | #2d7ff9 | Turkish tech news
shiftdelete | ShiftDelete.Net | shiftdelete.net | #e30613 | Turkish tech news
archwiki | ArchWiki | wiki.archlinux.org | #1793d1 | the Linux documentation everyone ends up on
distrowatch | DistroWatch | distrowatch.com | #3a5a9b | Linux distribution news
phoronix | Phoronix | www.phoronix.com | #4c9a2a | Linux hardware news and benchmarks
flathub | Flathub | flathub.org | #000000 | apps for Linux
lwn | LWN.net | lwn.net | #c62828 | Linux and free software news
servethehome | ServeTheHome | www.servethehome.com | #005a9c | server and homelab hardware reviews
selfhst | selfh.st | selfh.st | #2f81f7 | self-hosted software news and directory
awesomeselfhosted | awesome-selfhosted | awesome-selfhosted.net | #5e81ac | list of software you can host yourself
linuxserver | LinuxServer.io | www.linuxserver.io | #da3b8a | maintained Docker images for home servers
proxmoxscripts | Proxmox VE Scripts | community-scripts.org | #e57000 | one-line installers for Proxmox
espn | ESPN | www.espn.com | #d00000 | sports scores and news
sofascore | Sofascore | www.sofascore.com | #374df5 | live scores and player ratings
flashscore | Flashscore | www.flashscore.com | #00141e | live scores
fotmob | FotMob | www.fotmob.com | #00985f | football scores, stats and news
transfermarkt | Transfermarkt | www.transfermarkt.com | #1a3151 | football transfers and market values
fbref | FBref | fbref.com | #9e1b32 | deep football statistics
whoscored | WhoScored | www.whoscored.com | #2b8a3e | football match stats and ratings
understat | Understat | understat.com | #1f77b4 | expected goals for football
theathletic | The Athletic | www.nytimes.com/athletic | #121212 | in-depth sports writing
bbcsport | BBC Sport | www.bbc.com/sport | #ffd230 | sports news
fpl | Fantasy Premier League | fantasy.premierleague.com | #37003c | official fantasy football
livefpl | LiveFPL | www.livefpl.net | #00a86b | live fantasy ranks and price changes
ffscout | Fantasy Football Scout | www.fantasyfootballscout.co.uk | #e63946 | fantasy football tips and stats
coachesvoice | The Coaches'Voice | www.coachesvoice.com | #111111 | football tactics explained by coaches
mackolik | Maçkolik | www.mackolik.com | #0a7d33 | Turkish live scores and football stats
sporx | Sporx | www.sporx.com | #d0021b | Turkish sports news
tff | TFF | www.tff.org | #e30a17 | Turkish Football Federation fixtures and tables
bbref | Basketball Reference | www.basketball-reference.com | #c9082a | basketball statistics
nba | NBA | www.nba.com | #1d428a | NBA scores, stats and video
hoopshype | HoopsHype | www.hoopshype.com | #f58220 | NBA rumors and salaries
spotrac | Spotrac | www.spotrac.com | #2e7d32 | contracts and salary caps
euroleague | EuroLeague | www.euroleaguebasketball.com | #f47321 | European basketball
eurohoops | Eurohoops | www.eurohoops.net | #e65100 | European basketball news
f1 | Formula 1 | www.formula1.com | #e10600 | official F1 site and live timing
f1tv | F1 TV | f1tv.formula1.com | #e10600 | watch F1 live
therace | The Race | www.the-race.com | #e4002b | motorsport news and analysis
autosport | Autosport | www.autosport.com | #e2001a | motorsport news
racefans | RaceFans | www.racefans.net | #c8102e | independent F1 coverage
statsf1 | StatsF1 | www.statsf1.com | #33691e | F1 statistics since 1950
pfr | Pro Football Reference | www.pro-football-reference.com | #013369 | NFL statistics
fangraphs | FanGraphs | www.fangraphs.com | #50ae26 | baseball analytics
sleeper | Sleeper | sleeper.com | #18e7ce | fantasy leagues
fantasypros | FantasyPros | www.fantasypros.com | #1e88e5 | fantasy rankings and advice
tennisabstract | Tennis Abstract | www.tennisabstract.com | #2e7d32 | tennis statistics
atptour | ATP Tour | www.atptour.com | #002865 | men's tennis scores and rankings
espncricinfo | ESPNcricinfo | www.espncricinfo.com | #03a9f4 | cricket scores and stats
tapology | Tapology | www.tapology.com | #b71c1c | MMA fight cards and records
letterboxd | Letterboxd | letterboxd.com | #202830 | film diary and reviews
imdb | IMDb | www.imdb.com | #f5c518 | film and TV database
justwatch | JustWatch | www.justwatch.com | #fbc500 | where to stream a film or show
mubi | MUBI | mubi.com | #001489 | curated film streaming
criterionchannel | Criterion Channel | www.criterionchannel.com | #000000 | classic and arthouse film streaming
rottentomatoes | Rotten Tomatoes | www.rottentomatoes.com | #fa320a | film review scores
tmdb | TMDB | www.themoviedb.org | #01b4e4 | film and TV database
trakt | Trakt | trakt.tv | #9f42c6 | track films and shows you watch
serializd | Serializd | www.serializd.com | #2c3440 | TV show diary and reviews
indiewire | IndieWire | www.indiewire.com | #e50914 | film news and criticism
rogerebert | RogerEbert.com | www.rogerebert.com | #b71c1c | film reviews
variety | Variety | variety.com | #111111 | entertainment industry news
deadline | Deadline | deadline.com | #c8102e | film and TV business news
boxofficemojo | Box Office Mojo | www.boxofficemojo.com | #f5c518 | box office numbers
bluraycom | Blu-ray.com | www.blu-ray.com | #0c4da2 | disc releases and transfer reviews
tspdt | They Shoot Pictures | www.theyshootpictures.com | #5d4037 | the 1,000 greatest films list
sensesofcinema | Senses of Cinema | www.sensesofcinema.com | #37474f | film journal
bfi | BFI | www.bfi.org.uk | #000000 | Sight and Sound and film culture
beyazperde | Beyazperde | www.beyazperde.com | #fecc00 | films and showtimes in Turkey
senscritique | SensCritique | www.senscritique.com | #1c9f5a | French film, book and game reviews
allocine | AlloCiné | www.allocine.fr | #fecc00 | films and showtimes in France
filmaffinity | FilmAffinity | www.filmaffinity.com | #4682b4 | film ratings for Spanish speakers
goodreads | Goodreads | www.goodreads.com | #553b08 | track and review books
storygraph | The StoryGraph | app.thestorygraph.com | #14919b | book tracking with reading stats
libby | Libby | libbyapp.com | #a61c49 | borrow library e-books and audiobooks
kindle | Kindle | read.amazon.com | #ff9900 | read Kindle books in the browser
gutenberg | Project Gutenberg | www.gutenberg.org | #7a4a2a | free public-domain books
standardebooks | Standard Ebooks | standardebooks.org | #394451 | carefully made free classics
openlibrary | Open Library | openlibrary.org | #e47911 | borrow and catalog books
archive | Internet Archive | archive.org | #2c2c2c | Wayback Machine, old books, recordings
bookfinder | BookFinder | www.bookfinder.com | #2e6da4 | compare prices for new and used books
abebooks | AbeBooks | www.abebooks.com | #c8102e | used and rare books
bookshop | Bookshop.org | bookshop.org | #573ba3 | buy books and support local shops
librarything | LibraryThing | www.librarything.com | #6d4c41 | catalog your own library
lithub | Literary Hub | lithub.com | #c62828 | book news and essays
fivebooks | Five Books | fivebooks.com | #00695c | experts pick the best books on a subject
fantasticfiction | Fantastic Fiction | www.fantasticfiction.com | #1565c0 | authors'books in series order
isfdb | ISFDB | www.isfdb.org | #455a64 | science fiction and fantasy bibliography
worldcat | WorldCat | search.worldcat.org | #7b2d8e | find a book in libraries near you
audible | Audible | www.audible.com | #f8991c | audiobooks
librivox | LibriVox | librivox.org | #2e6da4 | free public-domain audiobooks
hardcover | Hardcover | hardcover.app | #4f46e5 | book tracking
nyrb | New York Review | www.nybooks.com | #b71c1c | long-form book reviews
lrb | London Review of Books | www.lrb.co.uk | #111111 | literary essays and reviews
parisreview | The Paris Review | www.theparisreview.org | #a51c30 | literary interviews and fiction
binkitap | 1000Kitap | 1000kitap.com | #ff5b00 | Turkish readers'book tracking and quotes
kitapyurdu | Kitapyurdu | www.kitapyurdu.com | #e2001a | Turkish bookstore
nadirkitap | NadirKitap | www.nadirkitap.com | #8d6e63 | used and rare books in Turkey
applemusic | Apple Music | music.apple.com | #fa243c | music streaming
youtubemusic | YouTube Music | music.youtube.com | #ff0000 | music streaming
lastfm | Last.fm | www.last.fm | #d51007 | track what you listen to
rym | Rate Your Music | rateyourmusic.com | #1c5fa8 | album ratings, charts and genres
discogs | Discogs | www.discogs.com | #333333 | music database and record marketplace
genius | Genius | genius.com | #ffff64 | lyrics and their meaning
aoty | Album of the Year | www.albumoftheyear.org | #2a9d8f | album reviews and year lists
pitchfork | Pitchfork | pitchfork.com | #ef4035 | music reviews
nts | NTS Radio | www.nts.live | #000000 | online radio with deep selections
radiogarden | Radio Garden | radio.garden | #00c864 | live radio from around the world
statsfm | stats.fm | stats.fm | #1ed760 | your streaming statistics
setlistfm | setlist.fm | www.setlist.fm | #5fb000 | concert setlists
songkick | Songkick | www.songkick.com | #f80046 | concert alerts
allmusic | AllMusic | www.allmusic.com | #2b6fb3 | music database and reviews
musicbrainz | MusicBrainz | musicbrainz.org | #ba478f | open music encyclopedia
kexp | KEXP | www.kexp.org | #fbad18 | radio and live sessions
qobuz | Qobuz | www.qobuz.com | #0070ef | hi-res music streaming and store
headfi | Head-Fi | www.head-fi.org | #b71c1c | headphone community
asr | Audio Science Review | www.audiosciencereview.com | #1a5276 | measured audio gear reviews
stockx | StockX | stockx.com | #006340 | sneaker and streetwear resale prices
goat | GOAT | www.goat.com | #000000 | sneaker marketplace
soleretriever | Sole Retriever | www.soleretriever.com | #ff5a5f | sneaker releases and raffles
sneakernews | Sneaker News | sneakernews.com | #d32f2f | sneaker release news
hodinkee | Hodinkee | www.hodinkee.com | #000000 | watch stories and reviews
chrono24 | Chrono24 | www.chrono24.com | #0a5b3e | watch marketplace
watchuseek | WatchUSeek | www.watchuseek.com | #1565c0 | watch forums
watchcharts | WatchCharts | watchcharts.com | #2e7d32 | watch market prices
bricklink | BrickLink | www.bricklink.com | #0a3c8d | LEGO parts marketplace
brickset | Brickset | brickset.com | #36a1d4 | LEGO set database
rebrickable | Rebrickable | rebrickable.com | #2e7d32 | build alternates from LEGO sets you own
`;

// A field: id, the name and a few examples Apple Intelligence reads, words the guess looks for (a word matches the
// start of a typed word; a_b matches the two words next to each other; words of three letters or fewer match whole),
// its first space [name, icon, making?], the ready-made setup it borrows settings from, and its sites in order.
// tr/fr/es/uk: sites added for that language, right after the field's first three.
exports.fields=[
 {id:'gamer',name:'Gamer',hint:'plays PC or console games',like:'everyday',accent:'Aurora',space:['Gaming','game'],features:'shield lens sleeping',
  words:'gamer gaming gamers oyuncu oyun_sever oyunsever jugador videojuego videojugador jogador jogos joueur jeux_video геймер гравец ігри pc_gaming console playstation xbox nintendo steam pc_gamer oyun game games video_game',
  sites:'steam discord twitch youtube steamdb isthereanydeal howlongtobeat nexusmods reddit pcgamingwiki protondb opencritic epicgames gog backloggd ggdeals geforcenow dekudeals psnprofiles metacritic ign eurogamer humble xboxcloud trueachievements retroachievements gamefaqs resetera',tr:'donanimhaber technopat'},
 {id:'esports',name:'Competitive gamer',hint:'esports, ranked play, tournaments',like:'everyday',accent:'Midnight',space:['Gaming','game'],features:'shield sleeping lens',
  words:'esport espor e_spor competitive rekabetci ranked pro_player pro_gamer profesyonel_oyuncu turnuva tournament fps moba кіберспорт esportiva',
  sites:'liquipedia hltv vlr opgg trackergg faceit twitch discord leetify ugg prosettings startgg dotabuff youtube escharts aimlabs x overbuff'},
 {id:'cs2',name:'Counter-Strike player',hint:'CS2, CS:GO',like:'everyday',accent:'Midnight',space:['Gaming','game'],features:'shield sleeping lens',
  words:'cs2 csgo cs_go counter_strike counterstrike cs',
  sites:'hltv faceit leetify steam csstats liquipedia csnades prosettings csfloat refrag pricempire twitch discord youtube'},
 {id:'valorant',name:'Valorant player',hint:'Valorant',like:'everyday',accent:'Sunset',space:['Gaming','game'],features:'shield sleeping lens',
  words:'valorant valo',
  sites:'vlr trackergg thespike valoplant prosettings playvalorant liquipedia aimlabs twitch discord youtube'},
 {id:'lol',name:'League of Legends player',hint:'LoL, TFT',like:'everyday',accent:'Midnight',space:['Gaming','game'],features:'shield sleeping lens',
  words:'lol league_of_legends leagueoflegends tft teamfight wild_rift',
  sites:'opgg ugg lolalytics lolesports mobalytics leagueofgraphs metatft liquipedia twitch discord youtube'},
 {id:'dota',name:'Dota 2 player',hint:'Dota',like:'everyday',accent:'Clay',space:['Gaming','game'],features:'shield sleeping lens',
  words:'dota dota2',
  sites:'dotabuff liquipedia opendota stratz dota2protracker steam twitch discord youtube'},
 {id:'fortnite',name:'Fortnite or battle royale player',hint:'Fortnite, Apex Legends, Warzone',like:'everyday',accent:'Dusk',space:['Gaming','game'],features:'shield sleeping lens',
  words:'fortnite apex warzone battle_royale pubg',
  sites:'fortnitegg fortnitetracker trackergg apexstatus fnbr epicgames twitch discord youtube prosettings aimlabs'},
 {id:'mmo',name:'MMO and action RPG player',hint:'World of Warcraft, Final Fantasy XIV, Path of Exile, Diablo, Destiny, RuneScape',like:'everyday',accent:'Clay',space:['Gaming','game'],features:'web-panels sleeping shield',
  words:'mmo mmorpg wow warcraft world_of_warcraft ffxiv ff14 final_fantasy path_of_exile poe diablo destiny runescape osrs arpg raid raider',
  sites:'wowhead warcraftlogs raiderio icyveins maxroll poeninja curseforge fflogs osrswiki lightgg dim poetrade garlandtools universalis etro discord twitch youtube'},
 {id:'gacha',name:'Genshin and gacha player',hint:'Genshin Impact, Honkai: Star Rail, Zenless Zone Zero',like:'everyday',accent:'Rose',space:['Gaming','game'],features:'web-panels shield lens',
  words:'genshin honkai hoyoverse gacha star_rail zenless wuthering',
  sites:'hoyolab prydwen paimonmoe enka kqm youtube discord reddit twitch'},
 {id:'minecraft',name:'Minecraft player',hint:'Minecraft mods, servers, builds',like:'everyday',accent:'Matcha',space:['Gaming','game'],features:'shield web-panels lens',
  words:'minecraft',
  sites:'minecraftwiki modrinth curseforge planetminecraft namemc chunkbase aternos skindex spigotmc papermc youtube discord'},
 {id:'roblox',name:'Roblox player or creator',hint:'Roblox',like:'everyday',accent:'Glacier',space:['Gaming','game'],features:'shield web-panels lens',
  words:'roblox',
  sites:'roblox robloxcreate robloxforum rolimons youtube discord'},
 {id:'chess',name:'Chess player',hint:'chess',like:'everyday',accent:'Graphite',space:['Chess','game'],features:'web-panels focus lens',
  words:'chess satranc ajedrez xadrez echecs шахи шахіст',
  sites:'lichess chesscom chessable chesstempo chessresults chess2700 fide chessgames openingtree chessbase youtube twitch'},
 {id:'pokemon',name:'Pokémon player',hint:'Pokémon games, competitive battling, cards',like:'everyday',accent:'Honey',space:['Gaming','game'],features:'web-panels shield lens',
  words:'pokemon pokémon vgc',
  sites:'serebii smogon showdown bulbapedia pokemondb pikalytics limitlesstcg youtube discord'},
 {id:'tcg',name:'Card game player',hint:'Magic: The Gathering, Yu-Gi-Oh!, Hearthstone, trading cards',like:'everyday',accent:'Dusk',space:['Cards','game'],features:'web-panels lens shield',
  words:'mtg magic_the_gathering yugioh yu_gi_oh hearthstone tcg trading_card card_game kart_oyun commander',
  sites:'scryfall moxfield edhrec mtggoldfish seventeenlands tcgplayer cardmarket ygoprodeck masterduelmeta hsreplay limitlesstcg pricecharting youtube discord'},
 {id:'tabletop',name:'Tabletop role-player or board gamer',hint:'Dungeons & Dragons, Pathfinder, board games, game master',like:'everyday',accent:'Clay',space:['Game night','map'],features:'page-notes boards web-panels',
  words:'dnd d_d dungeons tabletop ttrpg pathfinder dungeon_master game_master board_game boardgame kutu_oyun frp masaustu_oyun jeu_de_role juego_de_mesa jogo_de_tabuleiro настільн',
  sites:'dndbeyond roll20 bgg foundryvtt owlbear koboldplus donjon inkarnate worldanvil aonprd drivethrurpg bga youtube discord'},
 {id:'speedrun',name:'Speedrunner',hint:'speedrunning',like:'everyday',accent:'Sunset',space:['Speedruns','bolt'],features:'web-panels sleeping shield',
  words:'speedrun speedrunner speedrunning',
  sites:'speedruncom twitch therun livesplit youtube discord gdq oengus'},
 {id:'simracing',name:'Sim racer',hint:'iRacing, Assetto Corsa, racing simulators',like:'everyday',accent:'Sunset',space:['Racing','car'],features:'web-panels sleeping shield',
  words:'sim_racing simracing iracing assetto sim_yaris sim_racer',
  sites:'iracing garage61 lfm coachdave tradingpaints overtake youtube discord twitch f1'},
 {id:'fm',name:'Football Manager player',hint:'Football Manager',like:'everyday',accent:'Matcha',space:['Gaming','game'],features:'web-panels page-notes shield',
  words:'football_manager fm fm24 fm25 fm26 menajer',
  sites:'fmscout sortitoutsi fminside fmarena sigames transfermarkt youtube reddit'},
 {id:'eafc',name:'EA FC player',hint:'EA Sports FC, FIFA Ultimate Team',like:'everyday',accent:'Matcha',space:['Gaming','game'],features:'web-panels shield lens',
  words:'fifa ea_fc eafc fc24 fc25 fc26 ultimate_team fut',
  sites:'futbin futgg eafcwebapp sofifa youtube twitch x reddit'},
 {id:'streamer',name:'Streamer',hint:'live streams on Twitch, Kick or YouTube',like:'everyday',accent:'Dusk',space:['Stream','film'],features:'never-sleep web-panels spaces',
  words:'streamer streaming stream yayinci yayin_yap canli_yayin twitch kick livestream live_stream стрімер стример emisor directo',
  sites:'twitchdash streamelements streamlabs youtubestudio discord kick sullygnome twitchtracker obs seventv streamscharts nightbot streamerbot vdoninja streambeats streamladder restream throne x tiktok betterttv nerdordie'},
 {id:'vtuber',name:'VTuber',hint:'virtual streamer with an avatar',like:'everyday',accent:'Rose',space:['Stream','film'],features:'never-sleep web-panels boards',
  words:'vtuber pngtuber',
  sites:'twitchdash youtubestudio vgen booth vroidhub live2d holodex streamelements discord x obs'},
 {id:'gamedev',over:'developer engineer designer',name:'Game developer',hint:'Unity, Unreal, Godot, indie games, game design',like:'developers',accent:'Aurora',space:['Game','game',1],features:'inspect never-sleep boards',
  words:'game_dev gamedev game_design game_programm build_game make_game making_game develop_game build_mobile_game make_mobile_game develop_mobile_game build_video_game make_video_game mobile_game_dev game_maker game_studio oyun_yap oyun_studyo oyun_gelistir oyun_yapim oyun_tasarim oyun_programc unity unreal godot indie_dev desarrollador_de_juegos desarrollo_de_videojuegos desenvolvedor_de_jogos developpeur_de_jeux розробник_ігор level_design',
  sites:'github itch unitydocs unrealdocs godotdocs fab steamworks kenney mixamo polyhaven sketchfab shadertoy freesound unityassets howtomarketagame gamalytic gdcvault redblob gamedeveloper steamdb opengameart quaternius sonniss bookofshaders ldjam discord unitydiscussions gamesindustry'},
 {id:'pixelart',name:'Pixel artist',hint:'pixel art, sprites',like:'designers',accent:'Dusk',space:['Pixels','palette',1],features:'pick-color boards all-images',
  words:'pixel_art pixelart pixel_artist sprite',
  sites:'lospec itch piskel opengameart kenney pinterest artstation x discord youtube'},
 {id:'anime',name:'Anime and manga fan',hint:'anime, manga, webtoons',like:'everyday',accent:'Rose',space:['Anime','star'],features:'reading-list shield lens',
  words:'anime manga otaku webtoon manhwa аніме',
  sites:'myanimelist anilist crunchyroll livechart anichart ann mangaplus mangaupdates webtoon animeschedule anidb animeplanet viz vndb reddit youtube'},
 {id:'pchardware',name:'PC builder and hardware enthusiast',hint:'PC parts, benchmarks, monitors',like:'everyday',accent:'Graphite',space:['Hardware','bolt'],features:'reader lens reading-list',
  words:'pc_build pc_builder hardware donanim bilgisayar_topla pc_topla sistem_topla overclock benchmark ekran_kart gpu',
  sites:'pcpartpicker rtings gamersnexus techpowerup videocardz tomshardware notebookcheck blurbusters cpubenchmark reddit youtube',tr:'donanimhaber technopat epey akakce incehesap'},
 {id:'tech',name:'Tech enthusiast',hint:'gadgets, phones, tech news',like:'everyday',accent:'Graphite',space:['Tech','bolt'],features:'reader reading-list lens',
  words:'tech_enthusiast technology teknoloji gadget tech_lover tecnologia technologie технолог geek',
  sites:'theverge arstechnica techmeme hackernews gsmarena macrumors rtings wirecutter producthunt youtube reddit x',tr:'webtekno shiftdelete donanimhaber technopat'},
 {id:'linux',name:'Linux user',hint:'Linux desktops and distributions',like:'developers',accent:'Graphite',space:['Linux','terminal'],features:'reader inspect reading-list',
  words:'linux arch ubuntu debian fedora nixos',
  sites:'archwiki github phoronix flathub distrowatch lwn protondb reddit hackernews youtube'},
 {id:'homelab',name:'Homelab and self-hosting',hint:'home servers, NAS, Docker, Proxmox',like:'developers',accent:'Graphite',space:['Homelab','terminal'],features:'never-sleep web-panels inspect',
  words:'homelab home_lab self_host selfhost nas proxmox home_server ev_sunucu',
  sites:'selfhst awesomeselfhosted servethehome linuxserver proxmoxscripts github dockerhub reddit cloudflare youtube'},
 {id:'football',name:'Football follower, coach or analyst',hint:'soccer fans, coaches, scouts, fantasy football',like:'everyday',accent:'Matcha',space:['Football','star'],features:'web-panels shield lens',
  words:'football soccer futbol futbolcu futebol fussball футбол taraftar football_fan futbol_antrenor scout fantasy_football fpl calcio football_coach',
  sites:'sofascore transfermarkt fotmob fbref whoscored flashscore understat theathletic bbcsport fpl livefpl ffscout coachesvoice youtube x reddit',tr:'mackolik sporx tff'},
 {id:'basketball',name:'Basketball follower',hint:'NBA, EuroLeague',like:'everyday',accent:'Sunset',space:['Basketball','star'],features:'web-panels shield lens',
  words:'basketball basketbol nba euroleague baloncesto basquete баскетбол',
  sites:'nba bbref espn hoopshype spotrac euroleague eurohoops theathletic youtube x reddit'},
 {id:'f1',name:'Formula 1 and motorsport follower',hint:'F1, racing',like:'everyday',accent:'Sunset',space:['Racing','car'],features:'web-panels shield lens',
  words:'f1 formula_1 formula1 motorsport motor_sporlari formule_1 motogp wec rally',
  sites:'f1 f1tv therace autosport racefans statsf1 youtube x reddit'},
 {id:'sports',name:'Sports follower',hint:'sports fans, fantasy leagues, NFL, baseball, tennis, cricket, MMA',like:'everyday',accent:'Sunset',space:['Sports','star'],features:'web-panels shield lens',
  words:'sports sport spor sporsever deportes esportes nfl mlb nhl baseball tennis tenis cricket mma ufc boks boxing fantasy_sport',
  sites:'espn sofascore flashscore theathletic bbcsport pfr fangraphs sleeper fantasypros tennisabstract atptour espncricinfo tapology youtube x reddit',tr:'mackolik sporx'},
 {id:'film',name:'Film lover or critic',hint:'cinephiles, film critics, series watchers',like:'everyday',accent:'Midnight',space:['Films','film'],features:'reading-list lens shield',
  words:'cinephile sinefil film_lover movie_buff film_critic film_elestirmen sinema_sever dizi series cinefilo cinephil кіноман movies filmsever film films movie sinema cinema',
  sites:'letterboxd imdb justwatch mubi criterionchannel rottentomatoes tmdb trakt serializd indiewire rogerebert variety deadline boxofficemojo bluraycom tspdt sensesofcinema bfi youtube',tr:'beyazperde',fr:'senscritique allocine',es:'filmaffinity'},
 {id:'books',name:'Reader and book lover',hint:'readers, book clubs, librarians, collectors',like:'students',accent:'Paper',space:['Reading','book'],features:'reader reading-list page-notes',
  words:'reader book_lover bookworm kitap_kurdu kitapsever okur kitap lector lectrice leitor lecteur читач books bookish librarian kutuphaneci bibliotec бібліотекар',
  sites:'goodreads storygraph libby kindle gutenberg standardebooks openlibrary archive bookfinder abebooks bookshop librarything lithub fivebooks fantasticfiction worldcat audible librivox hardcover isfdb nyrb lrb parisreview',tr:'binkitap kitapyurdu nadirkitap',fr:'senscritique'},
 {id:'listener',name:'Music lover',hint:'listeners, record collectors, audiophiles',like:'everyday',accent:'Sunset',space:['Music','headphones'],features:'tempo web-panels sleeping',
  words:'music_lover muziksever melomane melomano audiophile record_collector plak vinyl vinil dinleyici listener меломан',
  sites:'spotify applemusic youtubemusic lastfm rym bandcamp discogs genius aoty pitchfork nts soundcloud radiogarden statsfm setlistfm songkick allmusic musicbrainz kexp qobuz headfi asr'},
 {id:'sneakers',name:'Sneaker and streetwear collector',hint:'sneakers, streetwear resale',like:'everyday',accent:'Graphite',space:['Sneakers','cart'],features:'all-images lens shield',
  words:'sneaker sneakerhead streetwear ayakkabi_koleksiyon reseller',
  sites:'stockx goat soleretriever sneakernews hypebeast highsnobiety grailed instagram youtube'},
 {id:'watches',name:'Watch collector',hint:'wristwatches',like:'everyday',accent:'Graphite',space:['Watches','star'],features:'reader all-images lens',
  words:'watch_collector watches saat_koleksiyon horology horloger relojes saatci',
  sites:'hodinkee chrono24 watchuseek watchcharts instagram youtube reddit'},
 {id:'lego',name:'LEGO builder',hint:'LEGO sets and custom builds',like:'everyday',accent:'Honey',space:['Sets','star'],features:'all-images boards lens',
  words:'lego afol',
  sites:'bricklink brickset rebrickable youtube reddit instagram'},
];
