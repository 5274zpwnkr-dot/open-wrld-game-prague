// Adapted street database © OpenStreetMap contributors, ODbL 1.0.
// https://www.openstreetmap.org/copyright • Prague extract, 1 July 2019.
// Projected around 50.0872 N 14.4205 E, then fitted to the game's bridges,
// squares and gates. Small offsets and very short blocks are merged to
// leave room for two cars. Coordinates in metres, not navigation data.
export const oldTown = {
  // Karlova and the lanes down to the old market and Národní
  LIL: [4,-31,6.6], K1: [82,-26,7], JIL: [143,-35,7],
  BET: [18,89,6.8], H1: [91,100,7], KS1: [-49,121,6.4],
  KS2: [-39,169,6.5], DIV: [11,255,6.6],
  ANN: [-86,20,6], RTE: [15,16,6.6], JAL: [91,12,7], NAP: [-92,131,6],
  PER: [95,151,7], JUN: [254,149,7.6],
  // Josefov, the Clementinum and the Rudolfinum
  PLA: [-46,-103,6], ZAT: [88,-109,6.8], K2: [85,-161,6.7],
  KAF: [148,-144,7], SIR: [7,-246,6], SZ: [83,-215,6.6],
  SM1: [135,-216,6.8], SP: [196,-220,6.8], BRE: [187,-275,6.6],
  PAR: [229,-294,6.4], DUS: [289,-243,6.7], MIL: [322,-346,6],
  VP1: [38,-100,6.5], VP2: [26,-177,6.4], VP3: [44,-227,6.3],
  BIL: [296,-294,6.4], AUG: [379,-134,7],
  // Streets around the Týn church
  DLO: [310,-193,7], RYB: [432,-232,7], MAS: [435,-181,7],
  TYN: [376,-178,7], JAK: [431,-134,7.4], REP: [493,-134,7.5],
  // Havel's market, the Estates Theatre and Můstek
  MIC: [225,-20,7], HAV: [253,23,7.3], ML: [287,60,7.5],
  UHL: [180,91,7.3], ZEL: [332,0,7.4], PRK: [395,34,7.8]
};

const lane = (n,path,w=6.4,p=1.5) => ({n,w,p,k:'cobble',L:'b',R:'b',path});
export const oldStreets = [
  // The royal route (Karlova ways 4340676, 27667451, 128851986,
  // 109269611, 4340682 and 505520569). Dogleg up to Malé náměstí.
  lane('Karlova',['E3',[-38,-25],'LIL',[42,-23],'K1',[111,-32],'JIL',[159,-55],'OW'],6.6),
  lane('Husova',['H1',[87,47],'JAL','K1',[65,-66],'ZAT']),
  lane('Na Perštýně',['H1','PER','NR'],8,2),
  lane('Liliová',['LIL','RTE',[20,45],'BET'],6.1,1.3),
  lane('Anenská',['ANN',[-55,18],[-25,12],'RTE'],6,1.3),
  lane('Řetězová',['RTE',[44,17],[69,10],'JAL'],6,1.3),
  lane('Jilská',['JIL',[147,-6],[131,42],[117,71],'H1'],6.1,1.3),
  lane('Betlémská',['NAP','KS1',[-14,111],'BET']),
  lane('Betlémské náměstí',['BET',[47,96],'H1'],8.5,2.4),
  lane('Konviktská',['KS2',[11,141],[56,113],'H1']),
  lane('Karoliny Světlé',['KS1','KS2',[-23,223],'DIV'],6.8),
  lane('Bartolomějská',['DIV',[29,206],[54,182],'PER']),
  lane('Platnéřská',['PLA','VP1',[58,-102],'ZAT','KAF'],7,1.7),
  lane('Valentinská',['VP1',[31,-141],'VP2','VP3']),
  lane('Kaprova',['E4','VP2','K2','KAF','ON'],8.6,2.4),
  lane('Žatecká',['ZAT','K2','SZ']),
  lane('Maiselova',['KAF',[138,-183],'SM1',[157,-244],'BRE']),
  lane('Břehová',['E45',[135,-276],'BRE']),
  lane('Bílkova',['BRE','PAR',[260,-288],'BIL']),
  lane('Široká',['SIR','VP3','SZ','SM1','SP',[247,-225],'DUS'],7.6,1.8),
  {...lane('Pařížská',['ON',[208,-184],'SP',[211,-255],'PAR','E5'],12,4),tree:1,main:1},
  lane('Dušní',['DLO','DUS','BIL','MIL'],7,1.8),
  lane('Dlouhá',['OE',[293,-154],'DLO',[353,-216],[399,-227],'RYB','R1'],7.5,1.8),
  lane('Masná',['DLO',[344,-190],'TYN','MAS']),
  lane('Rybná',['RYB','MAS','JAK']),
  lane('Malá Štupartská',['TYN','AUG']),
  lane('Jakubská',['AUG','JAK','REP']),
  // Keep the Powder Gate on the final tangent of Celetná (way 27437431).
  lane('Celetná',['OE',[304,-100],[341,-93],[392,-87],[445,-84],'P'],7.4,1.9),
  {n:'Revoluční',names:['náměstí Republiky','Revoluční','Revoluční'],
    w:13,p:3.5,k:'asphalt',L:'b',R:'b',tr:1,main:1,path:['P','REP','R1','E6']},
  {...lane('Na Příkopě',['P',[445,-32],'PRK','M'],12,4.5),main:1},
  lane('Melantrichova',['OW',[225,-51],'MIC','HAV','ML']),
  lane('Na Můstku',['ML','M'],7,1.8),
  lane('Michalská',['MIC',[200,-11],[182,42],'UHL']),
  lane('Havelská',['UHL',[209,57],'HAV']),
  lane('Skořepka',['H1',[147,112],'UHL']),
  lane('Rytířská',['UHL',[207,103],'ML','ZEL'],7.2,1.8),
  lane('Železná',['OE',[303,-52],'ZEL']),
  lane('Havířská',['ZEL',[358,18],'PRK']),
  {n:'Národní',names:['28. října','Národní','Národní','Národní'],w:13,p:4,k:'asphalt',L:'b',R:'b',
    tr:1,main:1,path:['M','JUN',[222,164],'NR','DIV',[-40,277],'E2']}
];
