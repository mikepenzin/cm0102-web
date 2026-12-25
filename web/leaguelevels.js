// The level of a country's leagues by name, 1 the top one: made by web/test/leaguelevels-make.mjs from the game's own rules and names of
// every season; don't edit. A name with two numbers was a league of either level.
const LEVELS = {
  arg: { 1: "Argentine Premier Division|Liga Profesional de Fútbol|Primera División|Superliga Argentina|Torneo de Transición", 2: "Argentine Second Division|Primera B Nacional|Primera Nacional" },
  aus: { 1: "A-League|A-League Men|Australian National Soccer League|National Soccer League" },
  bel: { 1: "Belgian First Division|Belgian First Division A|Belgian Pro League", 2: "Belgian First Division B|Belgian Second Division|Challenger Pro League", 3: "Belgian Division 1|Belgian First Amateur Division|Belgian National Division 1|Belgian Third Division|Belgian Third Division A|Belgian Third Division B|First Amateur Division|National Division 1" },
  bra: { 1: "Brazilian National First Division|Campeonato Brasileiro Série A|Série A", 2: "Brazilian National Second Division|Campeonato Brasileiro Série B|Série B", 3: "Brazilian National Third Division|Campeonato Brasileiro Série C|Série C" },
  cro: { 1: "Croatian First Division|HNL|Prva HNL", 2: "Croatian Second Division|Croatian Second Division North|Croatian Second Division South|Druga HNL|Druga HNL North|Druga HNL South|Prva NL" },
  den: { 1: "Danish Premier Division|Danish Superliga", 2: "Danish 1st Division|Danish First Division", 3: "Danish 2nd Division|Danish 2nd Divisions|Danish Second Division" },
  eng: { 1: "English Premier Division|FA Premier League|Premier League", 2: "Championship|EFL Championship|English First Division|First Division|Football League Championship|Football League First Division", 3: "EFL League One|English Second Division|Football League One|Football League Second Division|Second Division", 4: "EFL League Two|English Third Division|Football League Third Division|Football League Two|Third Division", 5: "Conference National|Conference Premier|English Conference|Football Conference|National League" },
  fin: { 1: "Finnish Premier Division|Veikkausliiga", 2: "Finnish First Division|Finnish First Division North|Finnish First Division South|Ykkönen|Ykkösliiga" },
  fra: { 1: "Division 1|French First Division|Ligue 1", 2: "Division 2|French Second Division|Ligue 2", 3: "Championnat National|French National|Ligue 3", 4: "CFA|French CFA|National 1", '4,5': "National 2", 5: "CFA 2|French Lower Division|National 3" },
  ger: { 1: "Bundesliga|German First Division", 2: "2. Bundesliga|German Second Division", 3: "3. Liga|German Regional|German Regional Division East|German Regional Division North|German Regional Division South|German Regional Division West/Southwest|Regionalliga" },
  gre: { 1: "Alpha Ethniki|Greek National A Division|Super League 1|Super League Greece", 2: "Beta Ethniki|Football League|Football League North|Football League South|Greek National B Division|Super League 2|Super League 2 North|Super League 2 South" },
  hol: { 1: "Dutch Premier Division|Eredivisie", 2: "Dutch First Division|Eerste Divisie" },
  ire: { 1: "Irish Premier Division|League of Ireland Premier Division|Premier Division", 2: "First Division|Irish First Division|League of Ireland First Division" },
  ita: { 1: "Italian Serie A|Serie A", 2: "Italian Serie B|Serie B", 3: "Italian Serie C1/A|Italian Serie C1/B|Lega Pro Prima Divisione girone A|Lega Pro Prima Divisione girone B|Lega Pro girone A|Lega Pro girone B|Prima Divisione girone A|Prima Divisione girone B|Serie C girone A|Serie C girone B|Serie C1 girone A|Serie C1 girone B", '3,4': "Lega Pro girone C|Serie C girone C", 4: "Italian Serie C2/A|Italian Serie C2/B|Italian Serie C2/C|Lega Pro Seconda Divisione girone A|Lega Pro Seconda Divisione girone B|Lega Pro Seconda Divisione girone C|Seconda Divisione girone A|Seconda Divisione girone B|Seconda Divisione girone C|Serie C2 girone A|Serie C2 girone B|Serie C2 girone C" },
  jap: { 1: "J.League Division 1|J1 100 Year Vision League|J1 League|Japanese J-League 1", 2: "J.League Division 2|J2 League|J2/J3 100 Year Vision|J2/J3 100 Year Vision League|Japanese J-League 2" },
  kor: { 1: "K League|K League 1|K League Classic|Korean League" },
  nir: { 1: "IFA Premiership|Irish League Premier Division|Irish Premier League|NIFL Premiership|Northern Irish League Premier Division|Premier Division", 2: "First Division|IFA Championship|IFA Championship 1|Irish First Division|Irish League First Division|NIFL Championship|NIFL Championship 1|Northern Irish League First Division" },
  nor: { 1: "Eliteserien|Norwegian Premier Division|Tippeligaen", 2: "1. divisjon|Adeccoligaen|Norwegian First Division|OBOS-ligaen" },
  pol: { 1: "Ekstraklasa|Polish First Division", '1,2': "I liga", 2: "II liga|Polish Second Division" },
  por: { 1: "Portuguese Premier League|Primeira Liga", 2: "Liga Portugal 2|Liga de Honra|LigaPro|Portuguese Second League|Segunda Liga", 3: "Campeonato Nacional de Seniores|Campeonato de Portugal|Liga 3|Portuguese Second Division B|Portuguese Second Division B Central|Portuguese Second Division B North|Portuguese Second Division B South|Segunda Divisão|Segunda Divisão B|Seniores" },
  rus: { 1: "Premier League|Russian Football Premier League|Russian Premier Division|Russian Premier League", 2: "Football National League|Russian First Division|Russian First League" },
  sco: { 1: "Scottish Premier Division|Scottish Premier League|Scottish Premiership", 2: "Scottish Championship|Scottish First Division", 3: "Scottish League One|Scottish Second Division", 4: "Scottish League Two|Scottish Third Division" },
  spa: { 1: "Primera División|Spanish First Division", 2: "Segunda División|Spanish Second Division", 3: "Primera División RFEF|Primera Federación|Segunda División B|Spanish Second Division B|Spanish Second Division B1|Spanish Second Division B2|Spanish Second Division B3|Spanish Second Division B4" },
  swe: { 1: "Allsvenskan|Swedish Premier Division", 2: "Superettan|Swedish First Division", 3: "Division 1|Division 2|Ettan|Swedish Second Division|Swedish Second Division East Gotaland|Swedish Second Division East Svealand|Swedish Second Division North|Swedish Second Division South Gotaland|Swedish Second Division West Gotaland|Swedish Second Division West Svealand" },
  tur: { 1: "1. Lig|Süper Lig|Turkish Premier Division", 2: "Lig A|Second League Category A|TFF 1. Lig|Turkish 2. Division Category A", 3: "Lig B|Second League Category B|TFF 2. Lig|Turkish 2. Division Category B" },
  usa: { 1: "American Major League|Major League Soccer" },
  wel: { 1: "Cymru Premier|League of Wales|Welsh Premier Division|Welsh Premier League" },
};
const levels = Object.values(LEVELS).map((c) => new Map(Object.entries(c).flatMap(([l, names]) => names.split('|').map((n) => [n, l.split(',').map(Number)]))));

// How a club moved that was in league a and is in league b a year later: 'up', 'down', or null when the names don't say it for sure (not
// the game's, or the same words are two countries' or two levels' and they don't agree).
/** @param {{ name: string }} a @param {{ name: string }} b */
export function moveOf(a, b) {
  const ways = new Set(levels.filter((c) => c.has(a.name) && c.has(b.name)).flatMap((c) => c.get(a.name).flatMap((x) => c.get(b.name).map((y) => Math.sign(x - y)))));
  return ways.size !== 1 || ways.has(0) ? null : ways.has(1) ? 'up' : 'down';
}
