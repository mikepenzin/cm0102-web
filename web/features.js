// The page's features in early access (web/README.md, "Levels and early access"): a new feature adds its line here
// when it is built, { key, name } (key: a-z, 0-9 and -, the name in English for the admin page), and gates its entry
// point with early.js (earlyState, lockedHtml). On the main site a new key starts not released: no player sees anything of it
// until the owner releases it to Club Legends, and then to everyone, on the admin page's Early access tab (early.mjs). What
// shows it beside its gate (a tab, a heading, a line of Help) has data-gate="<key>" (early.js applyGates), which takes it away
// until then. A new option of the game is a feature too: its own key here, and in settings.js GROUPS. A feature the owner
// gives every player at once has everyone: true: one day, for everybody, and a check that shows it as any other.
// needs: the features without which it is half a feature; the admin page warns when it would be released before one of them.
// What's new (whatsnew.js) shows a feature to the players it opens to: title (its name for the player), line (one line
// of what it does) and where (where Show me takes the player: squad-hub, saves, options, patches, colours, backgrounds, online,
// online-games, pinch). title and line are English texts of the page, translated in the tables (web-languages skill).
// about: the one line of a feature that What's new does not list, for the admin page alone (English).
// The day for everyone of a feature that has none yet, inside the page and the server: never in the store, an answer, or shown.
export const NO_DAY = '9999-12-31';
// The features the live site had when each new one began to wait for its release (dfa70246, 24 December 2026). They are released,
// also when the store cannot be read (early.mjs, early.js), unless the owner takes one back. Never add a key here.
export const RELEASED_BEFORE = [
  'shortlist', 'scout-request', 'nationality', 'league-club', 'manager-attributes', 'club-finances', 'own-club',
  'player-details', 'attribute-colours', 'game-colours', 'game-options', 'season-review', 'plain-pc-download',
  'user-files', 'uncapped-attributes', 'school-wonderkids', 'any-club-finances', 'manager-attributes-own',
  'hidden-attributes', 'all-jobs-together', 'chairman-attributes', 'board-allows-any-fee', 'contract-back',
  'quick-result-button', 'history-appearances', 'squad-size-limit', 'rules-this-game', 'pause-injury-levels',
  'backgrounds', 'pinch-zoom', 'year-story', 'year-invite', 'browser-tip', 'online-play', 'online-plain-pc',
  'online-phone-host', 'online-reload-pause', 'online-open-games', 'online-my-games', 'online-pc-address', 'preview',
];
// An option of Settings, Patches is a row of the game's options there (game-options).
export const needsOf = (f) => [...(f.needs ?? []), ...(f.where === 'patches' ? ['game-options'] : [])];
export const FEATURES = [
  { key: 'shortlist', name: 'Scout to shortlist',
    title: 'Scout to shortlist', where: 'squad-hub',
    line: "Put a player the Scout finds on your manager's Short List." },          // Squad Hub: a Scout player onto a manager's Short List (shortlist.js)
  { key: 'scout-request', name: 'Scout a player',
    title: 'Scout a player', where: 'squad-hub',
    line: "Your club's scouts watch a player you pick in Squad Hub." },          // Squad Hub: the manager's club asks its scouts to watch him (shortlist.js)
  { key: 'nationality', name: 'Nationality filter',
    title: 'Nationality filter', where: 'squad-hub',
    line: "The Players list and the Scout by a player's nation." },        // Squad Hub: the Players list and the Scout by a player's nation
  { key: 'league-club', name: 'League and club filter',
    title: 'League and club filter', where: 'squad-hub',
    line: "The Players list by a club's league and by club." },     // Squad Hub: the Players list by a club's league and by club (editor.js)
  { key: 'value-for-money', name: 'Scout: value for money',
    title: 'Value for money', where: 'squad-hub',
    line: 'The Scout puts first the players who cost least for their ability.' },     // Squad Hub, Scout: Sort by, Value for money, and Value up to (scout.js scoutPrices)
  { key: 'scout-export', name: 'Scout: export to a spreadsheet',
    title: 'Export to a spreadsheet', where: 'squad-hub',
    line: "The Scout's list as a file for Excel and other spreadsheets." },     // Squad Hub, Scout: the button over the rows (app/src/hub/hub-scout.ts, scout.js sheetFile)
  { key: 'manager-attributes', name: 'Manager attributes',
    title: 'Manager attributes', where: 'squad-hub',
    line: "Change any manager's or coach's attributes, on the Staff tab." }, // Squad Hub, Managers tab: any manager's or coach's attributes, changed
  { key: 'club-finances', name: 'Club finances',
    title: 'Club finances', where: 'squad-hub',
    line: "Change any club's record, stadium and finances, on the Clubs tab." },           // Squad Hub, Clubs tab: any club's record, stadium and finances, changed as the GK editor does
  { key: 'own-club', name: 'Create your own club',
    title: 'Create your own club', where: 'squad-hub',
    line: 'Replace a club of any league with your own: its name, kits and ground, and a squad of new players in a style you choose.' }, // Squad Hub, a data set: the Create club tab (ownclub.js) and Create player
  { key: 'squad-planner', name: 'Squad planner',
    title: 'Squad planner', where: 'squad-hub',
    line: "Your club's squad by position: contracts, loans, injuries and the gaps, on the Planner tab." }, // Squad Hub, a saved game: the Planner tab (planner.js, web/app/src/hub/hub-planner.ts)
  { key: 'player-details', name: 'Player details',
    title: 'Player details', where: 'squad-hub',
    line: "Change a player's details, reputation, personality and contract." },        // Squad Hub, a player: details, reputation, personality, contract (GK editor's)
  { key: 'attribute-colours', name: 'Attribute colours',
    title: 'Attribute colours', where: 'squad-hub',
    line: 'Green or red for the best 1-20 values in Squad Hub.' },  // Squad Hub: green or red for the best 1-20 values (the viewer's choice)
  { key: 'add-leagues', name: 'Add leagues to a career',
    title: 'Add leagues to a career', where: 'squad-hub',
    line: 'More countries in a career you already have: a new save beside the old one.' },   // Squad Hub, its start: the Angular screen web/app/src/leagues (leaguespart.js, leaguesadd.js)
  { key: 'game-colours', name: 'Game colours',
    title: 'Game colours', where: 'colours',
    line: "The game's attribute numbers in the colours you chose for Squad Hub." },            // Help: the game's attribute numbers with Squad Hub's choice (gamecolours.js)
  { key: 'game-options', name: 'Game options',
    title: 'Game options', where: 'options',
    line: "The game's options from the page, in Settings." },            // Settings, Options: the game's options from the page (settings.js)
  { key: 'season-review', name: 'Season review',
    title: 'Season review', where: 'saves',
    line: 'A finished season of a save, and a picture to share.' },         // Saved games and Squad Hub: a finished season of a save, and a picture to share (review.js)
  { key: 'career-diary', name: 'Career diary',
    title: 'Careers', where: 'careers',
    line: 'Every career you play here, kept also when its save is gone.' },   // Saved games, the tab Careers (web/app/src/careers/, diarybook.js)
  { key: 'career-timeline', needs: ['season-review'], name: 'Career timeline',
    title: 'The story of your career', where: 'saves',
    line: 'Your seasons as a timeline with their main events, to save or share as a PDF or a picture.' },   // Season review's list of seasons and the tab Timeline of a career in Careers (web/app/src/timeline/, story.js, storyfile.js)
  { key: 'squad-progress', name: 'Progress between saves',
    title: 'Progress', where: 'squad-hub',
    line: 'Who grew and who faded between two saves of your career, and who came and went.' },   // Squad Hub of a saved game, the tab Progress (web/app/src/hub/hub-progress.ts, squadbook.js)
  { key: 'plain-pc-download', name: 'Download for the PC game (without the Bosman Edition)',
    title: 'Download for the PC game', where: 'saves',
    line: 'A copy of a save that the PC game without the Bosman Edition loads with its fixtures and results.' },   // Saved games, a save's ⋯ menu: the copy for CM 01/02 3.9.68 (pcsave.js)
  { key: 'user-files', name: 'Training, searches and printouts in Saved games',
    title: 'Training schedules, searches and printouts', where: 'saves',
    line: 'Download, upload and delete the training schedules, searches and printouts you saved in the game.' },   // Saved games: the tabs Training, Searches and Printouts (userfiles.js)
  // Each new game option is a feature (settings.js GROUPS, its fifth field): its row in Settings, Options.
  { key: 'uncapped-attributes', name: 'Option: attributes above 20',
    title: 'Attributes above 20', where: 'patches',
    line: "A player's attributes above 20 on his profile, in blue. Off by default." },
  { key: 'school-wonderkids', name: 'Option: School wonderkids only',
    title: 'School: wonderkids only', where: 'patches',
    line: 'The search code School lists wonderkids only. Off by default.' },
  { key: 'any-club-finances', name: "Option: any club's finances",
    title: "Any club's finances", where: 'patches',
    line: 'The finances of any club on its Info page.' },
  { key: 'manager-attributes-own', name: "Option: your manager's attributes",
    title: "Your manager's attributes", where: 'patches',
    line: "Your own manager's attributes on his profile. Off by default." },
  { key: 'hidden-attributes', name: 'Option: hidden attributes column',
    title: 'Hidden attributes', where: 'patches',
    line: 'A 4th column on the player profile with the attributes the game hides. Off by default.' },
  { key: 'all-jobs-together', name: 'Option: all jobs together',
    title: 'All jobs together', where: 'patches',
    line: 'Job Information lists the jobs of every nation together. Off by default.' },
  { key: 'chairman-attributes', name: "Option: chairmen's attributes",
    title: "Chairmen's attributes", where: 'patches',
    line: "A chairman's attributes on his profile. Off by default." },
  { key: 'board-allows-any-fee', name: 'Option: board allows any fee',
    title: 'Board allows any fee', where: 'patches',
    line: 'Your board no longer cancels a transfer for its fee. Off by default.' },
  { key: 'contract-back', name: 'Option: contract back',
    title: 'Contract back', where: 'patches',
    line: 'Change the contract you offered a player you are buying, before he answers, and offer a player another squad status after he turns one down. Off by default.' },
  { key: 'quick-result-button', name: 'Option: Quick Result button',
    title: 'Quick Result button', where: 'patches',
    line: 'Turn off the Quick Result button of the match screen, so it is not pressed by accident. On by default.' },
  { key: 'auto-save-own-file', name: 'Option: Auto Save keeps its own file',
    title: 'Auto Save keeps its own file', where: 'patches',
    line: "The game's Auto Save writes a file of its own, so your own save stays as you saved it. Off by default." },
  { key: 'tactics-positions', name: 'Option: positions in every tactics view',
    title: 'Positions in tactics', where: 'patches',
    line: "Each player's position in every view of the tactics screen. Off by default." },
  { key: 'middle-scores', name: 'Option: scores in the middle',
    title: 'Scores in the middle', where: 'patches',
    line: 'The two scores of a match side by side, between the names of the teams. Off by default.' },
  { key: 'history-appearances', name: 'Option: history appearances',
    title: 'History appearances', where: 'patches',
    line: "A player's appearances on Player History as one number, or league games only. Starts (subs) by default." },
  { key: 'compare-without-asking', name: 'Option: compare without asking',
    title: 'Compare without asking', where: 'patches',
    line: 'Compare Players sets a player at once, without the question. Off by default.' },
  { key: 'attribute-display', name: 'Option: show attributes as numbers, stars or hidden',
    title: 'Show attributes as', where: 'patches',
    line: 'Attributes as one to five stars, or hidden for a harder game. Numbers by default. Squad Hub keeps its numbers, and lists still sort by the values. In an online game it works for the host only.' },
  { key: 'clear-future-line', name: 'Option: clear Future line',
    title: 'Clear Future line', where: 'patches',
    line: "A player's Future line about a team mate, drawn like the other lines. Off by default." },
  { key: 'more-offer-amounts', name: 'Option: more offer amounts',
    title: 'More offer amounts', where: 'patches',
    line: "Bids up to 175m, and the same long list for an asking price. Off by default. In an online game the host's setting holds for everyone." },
  { key: 'no-price-complaints', name: 'Option: no price complaints',
    title: 'No price complaints', where: 'patches',
    line: "Your players no longer get upset about the asking price you set. Off by default. In an online game the host's setting holds for everyone." },
  { key: 'any-squad-status', name: 'Option: squad status of every player',
    title: 'Squad status of every player', where: 'patches',
    line: "See what a computer club thinks of its player: his squad status, on the Contract tab of his profile. Off by default. In an online game, on the host's own screens only." },
  { key: 'facilities-number', name: 'Option: training facilities as a number',
    title: 'Training facilities as a number', where: 'patches',
    line: "A club's General Info shows its training facilities out of 20, after the words. Off by default. In an online game, on the host's own screens only." },
  { key: 'squad-size-limit', name: 'Option: squad size limit',
    title: 'Squad size limit', where: 'patches',
    line: 'Up to 60 or 75 players in your club\'s squad, chosen for each new game. 50 by default.' },
  { key: 'substitutes', name: 'Option: substitutes',
    title: 'Substitutes', where: 'patches',
    line: 'More substitutes on the bench and in play, in every competition or only in some, chosen for each new game. Off by default.' },
  { key: 'european-squad-30', name: 'Option: 30 players for European cups',
    title: '30 players for European cups', where: 'patches',
    line: "Register 30 players for the European cups instead of 25, for your club and the computer's, chosen for each new game. Off by default." },
  { key: 'national-squads', name: 'Option: bigger national squads',
    title: 'Bigger national squads', where: 'patches',
    line: 'National squads of 30 players, 26 at a finals and for the B squad, instead of 26, 23 and 24, chosen for each new game. Off by default.' },
  { key: 'basque-any-player', name: 'Option: Basque clubs sign any player',
    title: 'Basque clubs sign any player', where: 'patches',
    line: 'Athletic Bilbao and the other Basque clubs can sign any player, chosen for each new game. Off by default.' },
  { key: 'foreign-limits-in', name: 'Option: no foreign limits in',
    title: 'No foreign limits in', where: 'patches',
    line: "Lift the foreign player limits in one country's leagues, or in the EU's, chosen for each new game. Off by default." },
  { key: 'loans-end', name: 'Option: loans can be ended at any time',
    title: 'Loans can be ended at any time', where: 'patches',
    line: 'Send back or recall a loan player at any time in France, Ireland, Finland, Germany and Italy too, chosen for each new game. Off by default.' },
  { key: 'keep-notes', name: 'Option: keep notes when a player joins',
    title: 'Keep notes when a player joins', where: 'patches',
    line: 'Your notes on a player stay when you buy him. The original deletes them. Off by default.' },
  { key: 'no-bids-on-loan', name: 'Option: no bids for players on loan',
    title: 'No bids for players on loan', where: 'patches',
    line: "While a player is out on loan, no club can bid for him, yours and the computer's alike. Off by default." },
  { key: 'restricted-tactics', name: 'Option: restricted tactics',
    title: 'Restricted tactics', where: 'patches',
    line: 'A harder game: no With Ball and Without Ball positions and no loading of tactics, chosen for each new game. Off by default.' },
  // The third choice of Restricted tactics; Off and On are the key before (settings.js, the row's more; the engine's lock 2).
  { key: 'no-club-best', name: 'Option: No Club, good players only',
    title: 'No Club: good players', where: 'patches',
    line: 'The search code No Club lists only good players without a club. Off by default.' },
  { key: 'tactics-positions-only', needs: ['restricted-tactics'], name: 'Option: restricted tactics, no positions for anyone',
    title: 'Restricted tactics: no positions for anyone', where: 'patches',
    line: 'No With Ball and Without Ball positions for you or for computer managers, and your own tactics still load, chosen for each new game. Off by default.' },
  { key: 'manager-potential-200', name: "Option: your manager's potential is 200",
    title: "Your manager's potential is 200", where: 'patches',
    line: 'Your manager starts with the highest potential, which big clubs look at, chosen for each new game. Off by default.' },
  { key: 'marking-limit', name: 'Option: limit of marking and positioning',
    title: 'Limit of marking and positioning', where: 'patches',
    line: 'Very high marking and positioning count as 100 or 75 in a match instead of turning into a low number, chosen for each new game. Off by default.' },
  // The rules of the game in play: six rule options can change for a loaded game in the game's Options box, Rules tab
  // (options_screen.c, rules.c rule_game_changeable); the page opens them in the engine (rt_web_rules_this_game) and
  // shows the row in Settings, Options (settings.js RULES_THIS_GAME). The owner's decision of 14 December 2026.
  { key: 'rules-this-game', needs: ['game-options'], name: 'Rules of the game in play',
    title: 'Rules of the game in play', where: 'options',
    line: "Six rules can change for the game you play, in the game's Options box, Rules tab." },
  // Pause on injury gains levels: Off and On stay open to everyone (the engine locks it in part, options_lock_open),
  // the two new levels are Club Legends' first.
  { key: 'pause-injury-levels', name: 'Option: pause on injury levels',
    title: 'Pause on injury', where: 'patches',
    line: 'The match can also pause for a bigger knock, or for every knock to one of your players. Off by default.' },
  { key: 'backgrounds', name: 'Backgrounds',
    title: 'Backgrounds', where: 'backgrounds',
    line: "The game's background pictures: a set, or your own." },                  // Settings, Options: the game's background pictures, a set or a Club Legend's own (backgrounds.js)
  { key: 'match-view', name: '2D match',
    title: '2D match', where: 'patches',
    line: 'Watch your matches on a pitch, with both sides as numbered players. Turn it on in Settings.' },   // the page's own option (gameoptions.js PAGE_OPTIONS), off by default; matchview.js (the owner, 31 December 2026)
  { key: 'squad-selection-presets', name: 'Option: squad selection presets',
    title: 'Squad selection presets', where: 'patches',
    line: 'Save up to ten selections for each squad, with the tactic, and put one in place from a list on the squad screen. On by default.' },   // the game's option squad_selection_presets (squad_presets.c)
  { key: 'pinch-zoom', name: 'Pinch to zoom',
    title: 'Pinch to zoom', where: 'pinch',
    line: 'On a touch screen, pinch the game to zoom in and look around.' },                // A touch screen: a pinch zooms the game's picture (touch.js); its row in Help's touch table
  { key: 'my-reports', name: 'Your reports in Help',
    title: 'Your reports', where: 'my-reports',
    line: 'What you sent to the developer, and how each report stands.' },                 // Help, under the answers: the reports this player sent, with their state (myreports.js)
  { key: 'install-app', name: 'Install the game as an app',
    title: 'Install the game', where: 'install',
    line: 'Put the game on your home screen or among your apps. It opens without the browser\'s bars.' },   // Help, As an app, and the browser tip on a phone: Install the game; the steps; the icon's shortcuts; a .sav opened with the app (install.js)
  { key: 'injuries-bans', name: 'Injuries and bans',
    title: 'Injuries and bans', where: 'squad-hub',
    line: "Who can't play for your club and for your next opponent, and how long it still takes." },   // Squad Hub, a saved game: the Planner's view Injuries and bans (unavailable.js, web/app/src/hub/hub-unavailable.ts)
  { key: 'stop-save', name: 'The newest save after a stop',
    about: 'After the game stopped on the screen, the next start names the newest save, with a button that opens it.' },   // a card over the game's start screen (stopsave.js; the owner, 26 December 2026)
  // Everyone's from the first day (everyone: true): one day for everybody, never locked; the line records it and its check.
  { key: 'year-story', name: 'Your 2026 in CM: the year story',
    about: "The year in the player's own saves, slide by slide, with a card to share, 20 December to 6 January.", everyone: true },   // Help and the note of 24 December: the year story and its card (yearcard.js; the owner, 10 December 2026: a Christmas gift, signed in or not)
  { key: 'year-invite', needs: ['year-story'], name: 'Your 2026 in CM: the invite before the game',
    about: "Offers the year story once before the game starts, to a player with a save.", everyone: true },   // before the game, once, for a player with a save, then the pill (loader.js yearInvite, yearPill; the owner, 12 December 2026)
  { key: 'browser-tip', name: 'Online play: the browser tip',
    about: "A line on a phone about the Home Screen app, with the code of an invite link.", everyone: true },   // A phone in a browser: a dismissible line about the Home Screen app, with the code of a ?join= link and its Copy code (onlineui.js drawTip; the owner, 16 December 2026: for everyone at once, joining is free)
  { key: 'poll-online-worlds', name: 'Poll: online worlds',
    about: "Three questions about an online server for many managers: a card once at the game's first menu, and a line in Help. Take it back here to close it; the result is in the tab Polls.", everyone: true },   // the card #poll-card, Help's row and the window #poll (polls.js, poll.js; the owner, 26 December 2026)
  // The Club Legends' for good (legends: true): no day, never opens to everyone (the owner, 7 December 2026).
  { key: 'online-play', name: 'Online play: host a game',
    title: 'Online play', where: 'online',
    line: "Host a network game in your browser and invite friends: they join free." },   // the Online panel, Host and join: the invite link, and the game's Start Network Game (onlineui.js; hosting stays for members after the early days)
  { key: 'online-plain-pc', needs: ['online-play'], name: 'Online play: friends on the PC game',
    about: "A host may let friends with the original PC game in, with CM01/02.app Link." },   // the Online panel, Host and join: "Friends on the PC game may join" (CM01/02.app Link)
  { key: 'online-phone-host', needs: ['online-play'], name: 'Online play: host from a phone (experimental)',
    about: "Host a game from an iPhone, iPad or Android phone, marked Experimental." },   // Online, Host and join on an iPhone, iPad or Android: Host a game, marked Experimental; the screen kept on and the save on leaving the page (phonehost.js)
  { key: 'online-reload-pause', needs: ['online-play'], name: 'Online play: a host\'s reload is a pause',
    about: "When a host's page reloads, the game waits five minutes for them." },   // Online, Host and join: the line about a reload while the game is open; the online save every 5 minutes, the relay's 5-minute hold, the Resume your online game box, the friends' join again (reloadpause.js; docs/specs/2026-12-16-online-reload-pause.md)
  { key: 'online-open-games', needs: ['online-play'], name: 'Online play: Open games',
    title: 'Open games', where: 'online-games',
    line: "Find a game other players have opened online, and join it." },   // the Online panel, Open games: the games hosts listed, each joins as a code does; "List my game in Open games" on Host and join (onlineui.js; the list pass, onlinepass.mjs)
  { key: 'online-my-games', needs: ['online-play'], name: 'Online play: My games',
    title: 'My games', where: 'online-mine',
    line: 'The online games you hosted and joined, to play them again with the same code.' },   // the Online panel, My games: this browser's hosted careers (code, link, Share, Host again) and joined games (Join again, whether the host is online), Remove (onlineui.js drawMine; online.js myGames)
  { key: 'online-pc-address', needs: ['online-plain-pc'], name: 'Online play: PC friends join by address, no download',
    about: "Friends on the PC game type an address and a code, with no download." },   // Online, Host and join, under "Friends on the PC game may join": what the PC friend types (the address, the code); the friend's invite card: Join from the PC game, first, Link after it (onlineui.js pcHostHtml, pcCardHtml; onlinepc.mjs)
  { key: 'preview', name: 'Preview of the next update',
    about: "Settings, Account: the button that opens the preview while one runs.", legends: true },   // Settings, Account: Open the preview (preview.js); the preview site itself (preview.mjs)
];
