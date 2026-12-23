// Every competition the game can give a career, for the test of the trophies (trophies.test.js) and their sheet
// (trophies-sheet.mjs). DATA: the competitions of a Bosman Edition save by their number (club_comp.dat, then
// nation_comp.dat, with those the game adds in later seasons). SEASONS: the other names a number has in the seasons from
// 2001/02 on (python3 -I tools/seasons/make_names.py --out <file>). NEW: names of new competitions
// (src/recomp_rt/win/season_new_cups.c, season_club_cups.c) and of the original database, their number unknown.
const DATA = `
Belgian First Division
Belgian Second Division
Belgian Third Division A
Belgian Third Division B
Danish Premier Division
Danish First Division
Danish Second Division
FA Premier League
Football League Championship
Football League One
Football League Two
French First Division
French Second Division
French National
French CFA
French Lower Division
German First Division
German Second Division
German Regional Division West/Southwest
German Regional Division East
German Regional Division North
German Regional Division South
Dutch Premier Division
Dutch First Division
Italian Serie A
Italian Serie B
Italian Serie C1/A
Italian Serie C1/B
Italian Serie C2/A
Italian Serie C2/B
Italian Serie C2/C
American Major League
American A-League
American D3-Pro League
Scottish Premier Division
Scottish First Division
Scottish Second Division
Scottish Third Division
Swedish Premier Division
Swedish First Division
Swedish Second Division South Gotaland
Swedish Second Division North
Swedish Second Division East Svealand
Swedish Second Division East Gotaland
Swedish Second Division West Svealand
Swedish Second Division West Gotaland
Portuguese Premier League
Portuguese Second League
Portuguese Second Division B North
Portuguese Second Division B Central
Portuguese Second Division B South
Portuguese Third Division
Spanish First Division
Spanish Second Division
Spanish Second Division B1
Spanish Second Division B2
Spanish Second Division B3
Spanish Second Division B4
South American Copa Libertadores
South American Super Cup
South American CONMEBOL Cup
South American Recopa
Asian Cup Winners' Cup
Argentine Premier Division
Argentine Second Division
Brazilian National First Division
Brazilian Rio de Janeiro State Championship
Brazilian São Paulo State Championship
Brazilian Cup
Japanese J-League 1
Japanese Emperor's Cup
Japanese Cup
Friendly
Brazilian North State Championship
Brazilian Central State Championship
Brazilian North Lower Division
Brazilian Central Lower Division
Brazilian São Paulo Lower Division
Brazilian Rio de Janeiro Lower Division
Brazilian National Second Division
Brazilian National Third Division
Japanese Super Cup
Japanese Football League
Japanese University League
Japanese Administrative Division
Argentine Metropolitan Zone
Argentine Interior Zone
Reserve
Argentine Third Division
Merconorte Cup
American MLS All-Stars
German League Cup
South American Copa Mercosur
English Conference
English FA Trophy
Conference Cup
French Champions Trophy
Swedish Lower Division
Spanish Lower Division
Portuguese Super Cup
Japanese J-League 2
Scottish League Challenge Cup
Dutch Super Cup
Spanish Second Division B
FIFA Club World Championship
German Regional
Portuguese Second Division B
Belgian Third Division
Swedish Second Division
Oceania Champions Cup
Asian Club Championship
Asian Super Cup
African Champions League
Finnish Cup
Finnish Premier Division
Finnish First Division North
Finnish First Division South
Finnish Lower Division
Finnish First Division
Irish Premier Division
Irish First Division
Irish League Cup
Irish Senior Challenge Cup
Irish Super Cup
Irish Leinster Senior League Premier
Irish Connacht Senior League
Irish Ulster Senior League
Irish Munster Senior League
Irish Group A
Irish Group B
Irish Group C
Irish Group D
Irish Group E
Polish First Division
Polish Second Division
Polish Lower Division
Polish League Cup
Polish FA Cup
Croatian First Division
Croatian Second Division
Croatian Lower Division
Croatian Cup
Greek Cup
Greek National A Division
Greek National B Division
Greek Lower Division
Croatian Third Division North
Croatian Third Division South
Croatian Third Division East
Croatian Third Division West
Croatian Third Division Central
Australian National Soccer League
Croatian Second Division North
Croatian Second Division South
Northern Irish League Premier Division
Northern Irish League First Division
Northern Irish League Lower Division
Northern Irish Cup
Northern Irish League Cup
Northern Irish County Antrim Shield
Northern Irish Gold Cup
Northern Irish Charity Shield
New South Wales Super League
Queensland Premier League
South Australian Premier League
Victorian Premier League
Western Australian Premier League
Turkish Lower Division
Turkish 2. Division Group 1
Turkish 2. Division Group 2
Turkish 2. Division Group 3
Turkish 2. Division Group 4
Turkish 2. Division Group 5
Turkish FA Cup
Turkish Premier Division
CIS Champions Cup
Russian Premier Division
Russian First Division
Russian Second Division - West
Russian Second Division - Central
Russian Second Division - South
Russian Second Division - East
Russian Second Division - Volga
Russian Second Division - Ural
Russian Lower Division
Welsh Premier Cup
Welsh Premier Division
Welsh Lower Division
Welsh Cup
Welsh League Cup
Russian Cup
Irish Presidents Cup
Italian C1 Super Cup
Greek Super Cup
Chinese First Division A
Chinese Second Division
Chinese Lower Division
Croatian Super Cup
Polish Super Cup
Copa Interamericana
Chinese First Division B
South African Premier Division
South African First Division
African CAF Cup
African Cup Winners' Cup
African Super Cup
Czech First Division
Czech Second Division
Yugoslav First Division
Yugoslav Second Division
Yugoslav Lower Division
Danish Kvalifikationsrækken
Chinese FA Cup
Chinese FA Super Cup
Mexican First Division
Mexican First Division A
Mexican Second Division
Mexican Lower Division
PrepreLibertadores Cup
PreLibertadores
Czech FA Cup
Czech Third Division CFL
Czech Third Division MSFL
Czech Fourth Division A
Czech Fourth Division B
Czech Fourth Division C
Czech Fourth Division D
Czech Fourth Division E
Czech Lower Division
Korean League
Korean FA Cup
Korean League Cup
Korean Super Cup
Korean All-Star Cup
Korean University League
Korean Amateur League
Korean High School League
Yugoslav Cup
South African First Division Inland
South African First Division Coastal
South African Charity Cup
South African Top 8 Cup
South African League Cup
South African Superbowl
South African Lower Divisions
Austrian Premier Division
Austrian First Division
Austrian Super Cup
Austrian Lower Division
Austrian FA Cup
Swiss National Division A
Swiss National Division B
Swiss Lower Division
Swiss Cup
Brazilian Gaúcho State Championship
Brazilian Gaúcho Lower Division
Brazilian Northeast State Championship
Brazilian Northeast Lower Division
Brazilian Bahia State Championship
Brazilian Bahia Lower Division
Brazilian Goiás State Championship
Brazilian Goiás Lower Division
Brazilian Minas Gerais State Championship
Brazilian Minas Gerais Lower Division
Brazilian Pernambuco State Championship
Brazilian Pernambuco Lower Division
Brazilian Paraná State Championship
Brazilian Paraná Lower Division
Brazilian Santa Catarina State Championship
Brazilian Santa Catarina Lower Division
Brazilian Champions Cup
Brazilian North Regional Cup
Brazilian Northeast Regional Cup
Brazilian Central Regional Cup
Brazilian South-Minas Regional Cup
Brazilian Rio-São Paulo Tournement
Brazilian Taça Brazil
Northern Irish Group A
Northern Irish Group B
Northern Irish Group C
Northern Irish Group D
Victorian State League
Western Australian State League
South Australian State League
New South Wales State League
Turkish 2. Division Category A
Turkish 2. Division Category B
Turkish 2. Divison Category B Group 1
Turkish 2. Division
Turkish 2. Division Category B G1
Turkish 2. Division Category B G2
Turkish 2. Division Category B G3
Turkish 2. Division Category B G4
Turkish 2. Division Category B G5
Finnish Second Division North
Finnish Second Division South
Finnish Second Division East
Finnish Second Division West
Irish Leinster Senior League Division One
Irish Munster Senior Cup
Irish Leinster Senior Cup
Irish First Division Shield
Irish Shield
Irish Top Four Cup
Irish Dublin City Cup
Irish P.J. Casey Cup
Irish Dublin and Belfast Inter-City Cup
Irish North-South Cup
Irish Blaxnit Cup
Irish Texaco Cup
Irish Tyler Cup
Swedish Fourth Division
Japanese U-18 Championship
Italian Serie D
A Premier Division
Norwegian Premier Division
Norwegian First Division
Norwegian Second Division Group 1
Norwegian Second Division Group 2
Norwegian Second Division Group 3
Norwegian Second Division Group 4
Norwegian Second Division Group 5
Norwegian Second Division Group 6
Norwegian Second Division Group 7
Norwegian Second Division Group 8
Intercontinental Cup
UEFA Champions League
European Cup Winners Cup
UEFA Cup
UEFA Super Cup
UEFA Intertoto Cup
Belgian Super Cup
Belgian Cup
Belgian League Cup
Danish Cup
French Cup
French League Cup
German Cup
Dutch Cup
Italian Cup
Italian Serie C Cup
Italian Super Cup
US Open Cup
CONCACAF Champions Cup
CONCACAF Cup Winners Cup
Norwegian Cup
Norwegian Third Division
Portuguese Cup
Spanish Cup
Spanish Super Cup
Swedish Cup
FA Cup
Football League Cup
FA Community Shield
Football League Trophy
Scottish Cup
Scottish League Cup
A Lower Division
English Isthmian League Premier Division
English Southern League Premier Division
English Northern Premier League Premier Division
Luxembourg National Division
Luxembourg Cup
Luxembourg Second Dvision
Indonesian Premier Division
Indonesian Second Division
Indonesian Premier Division East
Indonesian Premier Division West
Singaporean League
Singapore Cup
Singaporean Lower Division
Singaporean Prime League
Singaporean President's Cup
Afro-Asian Champions Cup
Gulf Club Champions Cup
Arab Club Champions Cup
Arab Cup Winners' Cup
Arab Super Cup
Far East Club Championship
Hong Kong First Division
Hong Kong Second Division
Hong Kong FA Cup
Hong Kong League Cup
Hong Kong Viceroy Cup
Hong Kong Senior Challenge Shield
Hong Kong Junior Challenge Shield
Indian National Football League
Indian Calcutta Super Division
Indian Dehli Senior Division
Indian Federation Cup
Indian Super Cup
Indian Bangalore Super Division
Indian Goan Professional League
Malaysian League Premier One
Malaysian League Premier Two
Indian Punjab State Soccer League
Hong Kong Third Division A
Hong Kong Third Division B
Indian Kerala Super League
Indian Mumbai League
Indian Guwahati Super Division
Thai Premier League
Indian Calcutta Lower Division
Indian Bangalore Lower Division
Indian Goan Lower Division
Indian Mumbai Lower Division
Indian Guwahati Lower Division
Malaysia Cup
Malaysian Charity Shield
Malaysian FA Cup
Indian Chennai League
Indian Haryana State Championship
Korean President Cup
Yugoslav Second Division North
Yugoslav Second Division East
Yugoslav Second Division West
Yugoslav Second Division South
Swedish Third Division Middle Gotaland
Swedish Third Division Middle Norrland
Swedish Third Division North Norrland
Swedish Third Division North Svealand
Swedish Third Division Northwest Gotaland
Swedish Third Division Northeast Gotaland
Swedish Third Division South Gotaland
Swedish Third Division South Norrland
Swedish Third Division Southwest Gotaland
Swedish Third Division Southeast Gotaland
Swedish Third Division West Svealand
Swedish Third Division East Svealand
Belgian Fourth Division  A
Belgian Fourth Division  B
Belgian Fourth Division  C
Belgian Fourth Division  D
'B' International
Under 21 International
OFC Nations Cup
FIFA Confederations Cup
FIFA World Cup qualification (OFC)
FIFA World Cup qualification (CONCACAF)
FIFA World Cup qualification (AFC)
FIFA World Cup qualification (CONMEBOL)
FIFA World Cup qualification (CAF)
FIFA World Cup qualification (UEFA)
UEFA European Championship qualifying
Asian Cup Qualifying
Asian Games Football Tournament
AFC Asian Cup
FIFA World Cup
Football at the Summer Olympics
UEFA European Championship
Copa América
African Cup of Nations
Suruga Bank Championship
FIFA Intercontinental Cup
AFC Champions League Two
Copa Libertadores Qualifying
UEFA Europa Conference League
CONCACAF Nations League
2003 CONCACAF Gold Cup
Finalissima
CONCACAF Gold Cup Qualifying
OFC Nations Cup Qualifying
Africa Cup of Nations Qualifying
AFC Asian Cup Qualifying
Greek Second Division Group 2
Campeonato Maranhense
Campeonato Amazonense
Campeonato Piauiense
Campeonato Acriano
Campeonato Potiguar
Campeonato Paraibano
Campeonato Alagoano
Campeonato Sergipano
Campeonato Brasiliense
Campeonato Capixaba
Campeonato Sul-Mato-Grossense
Campeonato Tocantinense
Turkish Super Cup
Setanta Sports Cup
German Super Cup
Danish Super Cup
Supercoppa di Serie C2
Trofeo de Campeones
Supercopa Argentina
Supercopa Internacional
Copa Argentina
Copa de la Liga Profesional
Australia Cup
Portuguese League Cup
Friendly Cup
Friendly Cup
`.trim().split('\n');
const SEASONS = {
  0: ["Belgian First Division A", "Belgian Pro League"],
  1: ["Belgian First Division B", "Challenger Pro League"],
  4: ["Danish Superliga"],
  5: ["Danish 1st Division"],
  6: ["Danish 2nd Division", "Danish 2nd Divisions"],
  7: ["Premier League"],
  8: ["EFL Championship", "Football League First Division"],
  9: ["EFL League One", "Football League Second Division"],
  10: ["EFL League Two", "Football League Third Division"],
  11: ["Division 1", "Ligue 1"],
  12: ["Division 2", "Ligue 2"],
  13: ["Championnat National", "Ligue 3"],
  14: ["CFA", "National 1", "National 2"],
  15: ["CFA 2", "National 2", "National 3"],
  16: ["Bundesliga"],
  17: ["2. Bundesliga"],
  22: ["Eredivisie"],
  23: ["Eerste Divisie"],
  24: ["Serie A"],
  25: ["Serie B"],
  26: ["Lega Pro Prima Divisione girone A", "Lega Pro girone A", "Serie C girone A", "Serie C1 girone A"],
  27: ["Lega Pro Prima Divisione girone B", "Lega Pro girone B", "Serie C girone B", "Serie C1 girone B"],
  28: ["Lega Pro Seconda Divisione girone A", "Lega Pro girone C", "Serie C girone C", "Serie C2 girone A"],
  29: ["Lega Pro Seconda Divisione girone B", "Serie C2 girone B"],
  30: ["Lega Pro Seconda Divisione girone C", "Serie C2 girone C"],
  31: ["Major League Soccer"],
  34: ["Scottish Premier League", "Scottish Premiership"],
  35: ["Scottish Championship"],
  36: ["Scottish League One"],
  37: ["Scottish League Two"],
  38: ["Allsvenskan"],
  39: ["Superettan"],
  46: ["Primeira Liga"],
  47: ["Liga Portugal 2", "Liga de Honra", "LigaPro", "Segunda Liga"],
  52: ["Primera División"],
  53: ["Segunda División"],
  58: ["Copa Libertadores"],
  63: ["Liga Profesional de Fútbol", "Primera División", "Superliga Argentina", "Torneo de Transición"],
  64: ["Primera B Nacional", "Primera Nacional"],
  65: ["Campeonato Brasileiro Série A"],
  66: ["Campeonato Carioca"],
  67: ["Campeonato Paulista Série A1"],
  68: ["Copa do Brasil"],
  69: ["J.League Division 1", "J1 100 Year Vision League", "J1 League"],
  70: ["Emperor's Cup"],
  71: ["J.League YBC Levain Cup", "J.League Yamazaki Nabisco Cup"],
  73: ["Campeonato Paraense"],
  74: ["Campeonato Mato-Grossense"],
  79: ["Campeonato Brasileiro Série B"],
  80: ["Campeonato Brasileiro Série C"],
  89: ["Copa Merconorte"],
  90: ["MLS All-Star Game"],
  91: ["DFB-Ligapokal", "DFL-Ligapokal"],
  92: ["Copa Mercosur"],
  93: ["Conference National", "Conference Premier", "Football Conference", "National League"],
  94: ["FA Trophy"],
  96: ["Trophée des Champions"],
  99: ["Supertaça Cândido de Oliveira"],
  100: ["J.League Division 2", "J2 League", "J2/J3 100 Year Vision League"],
  101: ["Scottish Challenge Cup"],
  102: ["Johan Cruyff Shield"],
  103: ["Primera División RFEF", "Primera Federación", "Segunda División B"],
  104: ["FIFA Club World Cup"],
  105: ["3. Liga", "Regionalliga"],
  106: ["Campeonato Nacional de Seniores", "Campeonato de Portugal", "Liga 3", "Segunda Divisão", "Segunda Divisão B"],
  107: ["Belgian Division 1", "Belgian First Amateur Division", "Belgian National Division 1"],
  108: ["Division 1", "Division 2", "Ettan"],
  109: ["OFC Champions League", "OFC Club Championship", "OFC Men's Champions League", "Oceania Club Championship"],
  110: ["AFC Champions League", "AFC Champions League Elite"],
  113: ["Suomen Cup"],
  114: ["Veikkausliiga"],
  118: ["Ykkönen", "Ykkösliiga"],
  119: ["League of Ireland Premier Division"],
  120: ["League of Ireland First Division"],
  121: ["League of Ireland Cup"],
  122: ["FAI Cup"],
  123: ["FAI Super Cup"],
  133: ["Ekstraklasa", "I liga"],
  134: ["I liga", "II liga"],
  136: ["Puchar Ekstraklasy", "Puchar Ligi Polskiej"],
  137: ["Polish Cup"],
  138: ["HNL", "Prva HNL"],
  139: ["Druga HNL", "Druga HNL North", "Prva NL"],
  141: ["Croatian Football Cup"],
  142: ["Greek Football Cup"],
  143: ["Alpha Ethniki", "Super League 1", "Super League Greece"],
  144: ["Beta Ethniki", "Football League", "Football League North", "Football League South", "Super League 2", "Super League 2 North", "Super League 2 South"],
  151: ["A-League", "A-League Men", "National Soccer League"],
  153: ["Druga HNL South"],
  154: ["IFA Premiership", "Irish League Premier Division", "Irish Premier League", "NIFL Premiership"],
  155: ["IFA Championship", "IFA Championship 1", "Irish First Division", "Irish League First Division", "NIFL Championship", "NIFL Championship 1"],
  157: ["Irish Cup"],
  158: ["Irish League Cup", "NIFL Cup"],
  161: ["Charity Shield", "NIFL Charity Shield"],
  173: ["Turkish Cup"],
  174: ["1. Lig", "Süper Lig"],
  176: ["Russian Football Premier League", "Russian Premier League"],
  177: ["Football National League", "Russian First League"],
  185: ["FAW Premier Cup"],
  186: ["Cymru Premier", "League of Wales", "Welsh Premier League"],
  191: ["LFA President's Cup", "President of Ireland's Cup", "President's Cup"],
  192: ["Supercoppa Serie C", "Supercoppa di Lega Pro", "Supercoppa di Lega di Prima Divisione", "Supercoppa di Lega di Serie C", "Supercoppa di Lega di Serie C1"],
  229: ["K League", "K League 1", "K League Classic"],
  230: ["Korea Cup"],
  231: ["Adidas Cup", "POSCO Cup", "Peace Cup Korea", "Rush & Cash Cup", "Samsung Hauzen Cup"],
  232: ["K League Super Cup"],
  254: ["Campeonato Gaúcho"],
  256: ["Campeonato Cearense"],
  258: ["Campeonato Baiano"],
  260: ["Campeonato Goiano"],
  262: ["Campeonato Mineiro Módulo I"],
  264: ["Campeonato Pernambucano"],
  266: ["Campeonato Paranaense"],
  268: ["Campeonato Catarinense"],
  270: ["Copa dos Campeões"],
  285: ["Lig A", "Second League Category A", "TFF 1. Lig"],
  286: ["Lig B", "Second League Category B", "TFF 2. Lig"],
  299: ["Munster Senior Cup"],
  300: ["Leinster Senior Cup"],
  315: ["Eliteserien", "Tippeligaen"],
  316: ["1. divisjon", "Adeccoligaen", "OBOS-ligaen"],
  328: ["UEFA Europa League"],
  335: ["Coupe de France"],
  336: ["Coupe de la Ligue"],
  337: ["DFB-Pokal"],
  338: ["KNVB Cup"],
  339: ["Coppa Italia"],
  340: ["Coppa Italia Lega Pro", "Coppa Italia Serie C"],
  341: ["Supercoppa Italiana"],
  342: ["Lamar Hunt U.S. Open Cup"],
  343: ["CONCACAF Champions League", "CONCACAF Champions' Cup"],
  345: ["Norgesmesterskapet"],
  347: ["Taça de Portugal"],
  348: ["Copa del Rey"],
  349: ["Supercopa de España"],
  350: ["Svenska Cupen"],
  352: ["EFL Cup"],
  353: ["FA Charity Shield"],
  354: ["EFL Trophy"],
};
const NEW = ["Africa Cup of Nations", "CONCACAF Gold Cup", "Conference League Cup", "Copa América Centenario", "Copa Centro-Oeste", "Copa Norte", "Copa Sudamericana", "Copa Sul-Sudeste", "Copa Verde", "Copa do Nordeste", "English Charity Shield", "English FA Cup", "English First Division", "English League Cup", "English Premier Division", "English Second Division", "European Champions Cup", "Finnish League Cup", "Japanese League Cup", "Liigacup", "Norwegian Super Cup", "OFC Men's Nations Cup", "OFC Nations Cup final", "Primeira Liga (Brazil)", "Recopa Sudamericana", "Russian Premier League Cup", "Russian Super Cup", "Supercopa do Brasil", "Supercup", "Supercupen", "Svenska Supercupen", "Swedish Super Cup", "Taça da Liga", "UEFA Conference League", "UEFA Nations League"];

// { id, name } of each; id null: unknown.
export const allNames = () => [...DATA.map((name, id) => ({ id, name })), ...Object.entries(SEASONS).flatMap(([id, l]) => l.map((name) => ({ id: +id, name }))), ...NEW.map((name) => ({ id: null, name }))];
