// The page's features in early access (web/README.md, "Levels and early access"): a new feature adds its line here
// when it is built, { key, name } (key: a-z, 0-9 and -, the name in English for the admin page), and gates its entry
// point with early.js (earlyState, lockedHtml). The server (early.mjs) gives a key it sees for the first time 14 days
// of Club Legends only; the admin page's Early access tab changes the day. Features already out are not listed. A new
// option of the game is a feature too: its own key here, and in settings.js GROUPS.
export const FEATURES = [
  { key: 'shortlist', name: 'Scout to shortlist' },          // Squad Hub: a Scout player onto a manager's Short List (shortlist.js)
  { key: 'scout-request', name: 'Scout a player' },          // Squad Hub: the manager's club asks its scouts to watch him (shortlist.js)
  { key: 'nationality', name: 'Nationality filter' },        // Squad Hub: the Players list and the Scout by a player's nation
  { key: 'league-club', name: 'League and club filter' },     // Squad Hub: the Players list by a club's league and by club (editor.js)
  { key: 'manager-attributes', name: 'Manager attributes' }, // Squad Hub, Managers tab: any manager's or coach's attributes, changed
  { key: 'club-finances', name: 'Club finances' },           // Squad Hub, Clubs tab: any club's record, stadium and finances, changed as the GK editor does
  { key: 'player-details', name: 'Player details' },        // Squad Hub, a player: details, reputation, personality, contract (GK editor's)
  { key: 'attribute-colours', name: 'Attribute colours' },  // Squad Hub: green or red for the best 1-20 values (the viewer's choice)
  { key: 'game-colours', name: 'Game colours' },            // Help: the game's attribute numbers with Squad Hub's choice (gamecolours.js)
  { key: 'game-options', name: 'Game options' },            // Settings, Options: the game's options from the page (settings.js)
  { key: 'season-review', name: 'Season review' },         // Saved games and Squad Hub: a finished season of a save, and a picture to share (review.js)
  // Each new game option is a feature (settings.js GROUPS, its fifth field): its row in Settings, Options.
  { key: 'uncapped-attributes', name: 'Option: attributes above 20' },
  { key: 'school-wonderkids', name: 'Option: School wonderkids only' },
  { key: 'any-club-finances', name: "Option: any club's finances" },
  { key: 'manager-attributes-own', name: "Option: your manager's attributes" },
  { key: 'hidden-attributes', name: 'Option: hidden attributes column' },
  { key: 'all-jobs-together', name: 'Option: all jobs together' },
  { key: 'chairman-attributes', name: "Option: chairmen's attributes" },
  { key: 'board-allows-any-fee', name: 'Option: board allows any fee' },
  { key: 'backgrounds', name: 'Backgrounds' },                  // Settings, Options: the game's background pictures, a set or a Club Legend's own (backgrounds.js)
  { key: 'pinch-zoom', name: 'Pinch to zoom' },                // A touch screen: a pinch zooms the game's picture (touch.js); its row in Help's touch table
  // The Club Legends' for good (legends: true): no day, never opens to everyone (the owner, 7 December 2026).
  { key: 'preview', name: 'Preview of the next update', legends: true },   // Settings, Account: Open the preview (preview.js); the preview site itself (preview.mjs)
];
