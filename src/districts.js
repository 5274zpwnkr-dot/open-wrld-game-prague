// North of the Vltava and the Smíchov valley. Hand-plotted in the game's
// compressed coordinates. Each junction is shared by traffic, map and road mesh.
export const junctions = {
  CZ: [250,-513,6], ST: [500,-521,6], PT: [500,-810,29],
  // Milady Horákové, the Letná plateau, and the approach to Dejvice
  LTW: [-300,-590,52], LS: [0,-661,52], LE: [272,-762,43],
  D0: [-935,-650,38], D1: [-715,-650,48], D2: [-509,-655,51],
  D3: [-712,-839,41], D4: [-500,-852,48], D5: [-744,-526,55],
  ST1: [-289,-789,51], ST2: [-250,-979,50], LN: [0,-1001,52],
  LNE: [262,-985,45], HN: [506,-979,29], HM: [672,-924,22],
  HE: [860,-793,13], HX: [686,-763,20], HS: [700,-606,13],
  // Smíchov and the two ends of Palackého most
  PW: [-187,780,6], PE: [2,780,6], A0: [-408,770,7],
  A1: [-607,651,12], A2: [-798,669,20], A3: [-745,827,18],
  A4: [-580,826,11], A5: [-396,931,9], A6: [-578,979,12],
  A7: [-960,536,21], A8: [-304,549,7], A9: [-300,655,7],
  S1: [116,780,8]
};

export const parking = { x:0, z:-832, y:42, halfWidth:25, halfLength:52 };
export const bore = { x:500, south:-558, north:-776, halfWidth:7.25 };
export const routes = [
  { n:'Čechův most', w:12, p:2.5, k:'asphalt', L:'B', R:'B', bridge:'cech', tr:1, main:1,
    path:['E5',[252,-428,8.6],'CZ'] },
  { n:'Štefánikův most', w:15, p:2.5, k:'asphalt', L:'B', R:'B', bridge:'stefanik', tr:1, main:1,
    path:['E6',[500,-435,8.6],'ST'] },
  { n:'Palackého most', w:13, p:2.4, k:'asphalt', L:'B', R:'B', bridge:'palacky', tr:1, main:1,
    path:['PW',[-93,780,8.5],'PE'] },
  { n:'Letenský tunel', w:11, p:1.75, k:'asphalt', L:'u', R:'u', main:1, bore:true,
    path:['ST',[500,-557,7],[500,-768,27],'PT'] },
  { n:'Garáže Letná', w:9.8, p:0, k:'asphalt', L:'u', R:'u', flush:1, garage:true,
    path:['LS',[0,-688,51.8],[0,-775,42],[0,-889,42],[0,-974,51.8],'LN'] },

  { n:'Evropská', w:13, p:3, k:'asphalt', L:'s', R:'t', main:1, tr:1,
    path:['D0',[-830,-660],'D1'] },
  { n:'Československé armády', w:11, p:3, k:'asphalt', L:'b', R:'s', main:1, tree:1,
    path:['D1','D2',[-398,-631],'LTW'] },
  { n:'Jugoslávských partyzánů', w:12, p:3, k:'asphalt', L:'s', R:'b', tr:1,
    path:['D1',[-694,-745],'D3'] },
  { n:'Svatovítská', w:11, p:3, k:'asphalt', L:'t', R:'s', tr:1, path:['D1','D5'] },
  { n:'Bubenečská', w:9, p:2, k:'cobble', L:'s', R:'t',
    path:['D5',[-625,-552],'D2',[-487,-740],'D4'] },
  { n:'Rooseveltova', w:9, p:2.5, k:'asphalt', L:'t', R:'s', tree:1,
    path:['D3',[-625,-873],'D4',[-397,-824],'ST1'] },
  { n:'Korunovační', w:11, p:3, k:'asphalt', L:'s', R:'b', main:1,
    path:['LTW','ST1','ST2'] },
  { n:'Pod kaštany', w:8, p:2, k:'cobble', L:'t', R:'s', tree:1,
    path:['D4',[-426,-944],'ST2'] },
  { n:'Výstaviště', w:12, p:3, k:'asphalt', L:'t', R:'t', tr:1, main:1,
    path:['ST2','LN','LNE','HN','HM','HE'] },
  { n:'Kamenická', w:9, p:2, k:'cobble', L:'s', R:'b', path:['LE','LNE'] },
  { n:'Dukelských hrdinů', w:11, p:3, k:'asphalt', L:'b', R:'s', tr:1, main:1,
    path:['PT','HN'] },
  { n:'Veletržní', w:11, p:3, k:'asphalt', L:'s', R:'b', main:1,
    path:['PT',[586,-781],'HX','HE'] },
  { n:'Bubenská', w:10, p:2.5, k:'asphalt', L:'t', R:'t', main:1,
    path:['HM','HX','HS'] },
  { n:'Argentinská', w:12, p:3, k:'asphalt', L:'s', R:'t', main:1,
    path:['HE',[866,-680],'NB'] },

  { n:'Lidická', w:12, p:3, k:'asphalt', L:'b', R:'b', main:1, tr:1, path:['A0','PW'] },
  { n:'Na Moráni', w:10, p:2, k:'asphalt', L:'b', R:'s', tr:1, path:['PE','S1'] },
  { n:'Kartouzská', w:10, p:3, k:'asphalt', L:'s', R:'b', path:['A1','SX'] },
  { n:'Křížová', w:11, p:2, k:'asphalt', L:'t', R:'s', main:1,
    path:['SM',[-590,537],'A1','A4','A6'] },
  { n:'Vrchlického', w:10, p:2, k:'asphalt', L:'t', R:'s',
    path:['A7',[-886,627],'A2','A1'] },
  { n:'Jinonická', w:9, p:2, k:'asphalt', L:'s', R:'t',
    path:['PL',[-791,564],'A2',[-802,748],'A3'] },
  { n:'U Santošky', w:8, p:2, k:'cobble', L:'s', R:'s',
    path:['A3',[-676,809],'A4',[-471,820],'A0'] },
  { n:'Na Knížecí', w:10, p:2.5, k:'asphalt', L:'s', R:'t',
    path:['A6',[-487,950],'A5',[-296,937],'S0'] },
  { n:'Nádražní', w:12, p:3, k:'asphalt', L:'b', R:'s', tr:1, main:1,
    path:['A0','A5'] },
  { n:'V botanice', w:8, p:2, k:'cobble', L:'b', R:'s', path:['A9','A8','LW'] }
];
