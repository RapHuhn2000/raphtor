'use strict';
// ============================================================ CONSTANTS & DATA
const W=64,H=64,CX=32,CY=32;
const DX=[1,0,-1,0],DY=[0,1,0,-1];
const AREA=[12,16,22,32];
const TICK=0.05;
const PREFIX='fabrikkoop-v1-';
const SAVE_KEY='fabrikkoop_save_v1';
const $=id=>document.getElementById(id);

const ITEMS={
  iron_ore:{n:'Eisenerz',v:1,rp:.1,c:0x8796a8,sh:'ore'},
  copper_ore:{n:'Kupfererz',v:1,rp:.1,c:0xd9824a,sh:'ore'},
  coal:{n:'Kohle',v:1.5,rp:.1,c:0x262626,sh:'ore'},
  stone:{n:'Stein',v:.8,rp:.1,c:0xb0a796,sh:'ore'},
  iron_plate:{n:'Eisenplatte',v:4,rp:1,c:0xd4dde6,sh:'plate'},
  copper_plate:{n:'Kupferplatte',v:4,rp:1,c:0xf09a5c,sh:'plate'},
  brick:{n:'Ziegel',v:5,rp:1,c:0xb5523b,sh:'brick'},
  gear:{n:'Zahnrad',v:12,rp:3,c:0x9aa5b1,sh:'gear'},
  wire:{n:'Kupferdraht',v:3,rp:.8,c:0xffae42,sh:'wire'},
  circuit:{n:'Schaltkreis',v:40,rp:10,c:0x2fbf5f,sh:'chip'},
  steel:{n:'Stahl',v:25,rp:6,c:0x5d6d7e,sh:'bar'},
  engine:{n:'Motor',v:120,rp:30,c:0x3f6fb5,sh:'engine'},
  processor:{n:'Prozessor',v:320,rp:70,c:0x9b4dca,sh:'chip'},
  robot:{n:'Roboter',v:1500,rp:300,c:0xf1c40f,sh:'robot'},
  pipe:{n:'Rohr',v:6,rp:1.5,c:0x8c96a0,sh:'pipe'},
  frame:{n:'Stahlrahmen',v:90,rp:18,c:0x7f8c8d,sh:'frame'},
  battery:{n:'Batterie',v:70,rp:15,c:0x27ae60,sh:'battery'},
  solar:{n:'Solarmodul',v:300,rp:60,c:0x2c4ea8,sh:'solar'},
  satellite:{n:'Satellit',v:15000,rp:3000,c:0xecf0f1,sh:'sat'},
};
const IKEYS=Object.keys(ITEMS), IK={}; IKEYS.forEach((k,i)=>IK[k]=i);
const ORE_ITEM=[null,'iron_ore','copper_ore','coal','stone'];
const ORE_NAME=['','Eisenerz','Kupfererz','Kohle','Stein'];
const ORE_COL=['','#6c7a8a','#a8673d','#2c2d30','#948b7c'];

const RECIPES={
  smelt_iron:{m:'smelter',in:{iron_ore:1},out:{iron_plate:1},t:1.6},
  smelt_copper:{m:'smelter',in:{copper_ore:1},out:{copper_plate:1},t:1.6},
  smelt_brick:{m:'smelter',in:{stone:2},out:{brick:1},t:2.4},
  steel:{m:'foundry',in:{iron_plate:2,coal:1},out:{steel:1},t:3},
  gear:{m:'assembler',in:{iron_plate:2},out:{gear:1},t:1.5},
  wire:{m:'assembler',in:{copper_plate:1},out:{wire:2},t:1},
  circuit:{m:'assembler',in:{iron_plate:1,wire:3},out:{circuit:1},t:3,req:'circ'},
  engine:{m:'assembler',in:{gear:2,steel:1,pipe:2},out:{engine:1},t:5,req:'eng'},
  processor:{m:'assembler',in:{circuit:2,steel:2},out:{processor:1},t:7,req:'proc'},
  robot:{m:'assembler',in:{engine:1,processor:1,brick:4},out:{robot:1},t:12,req:'robot'},
  pipe:{m:'assembler',in:{iron_plate:1},out:{pipe:1},t:1,req:'pipe'},
  frame:{m:'assembler',in:{steel:2,brick:3},out:{frame:1},t:4,req:'frame'},
  battery:{m:'assembler',in:{copper_plate:2,steel:1},out:{battery:1},t:4,req:'chem'},
  solar:{m:'assembler',in:{circuit:1,battery:1,wire:4},out:{solar:1},t:6,req:'solar'},
  satellite:{m:'assembler',in:{robot:1,solar:4,frame:4,processor:2},out:{satellite:1},t:20,req:'space'},
};
const RKEYS=Object.keys(RECIPES), RK={}; RKEYS.forEach((k,i)=>RK[k]=i);

const BUILD={
  belt:{n:'Förderband',ic:'➡️',cost:1,grow:1,d:'Transportiert Items in Pfeilrichtung. Gedrückt ziehen zum Legen.'},
  miner:{n:'Bohrer',ic:'⛏️',cost:15,grow:1.15,d:'Auf Erz platzieren. Gibt Erz in Pfeilrichtung aus.',up:1},
  smelter:{n:'Schmelzofen',ic:'🔥',cost:40,grow:1.15,d:'Erz → Platten · 2 Stein → Ziegel.',up:1},
  assembler:{n:'Montierer',ic:'⚙️',cost:150,grow:1.15,d:'Baut Bauteile nach gewähltem Rezept (anklicken).',req:'asm',up:1},
  splitter:{n:'Verteiler',ic:'🔀',cost:25,grow:1.05,d:'Verteilt Items abwechselnd in alle Richtungen.',req:'split'},
  lab:{n:'Labor',ic:'🧪',cost:50,grow:1.35,d:'Verwandelt jedes gelieferte Item in Forschungspunkte.'},
  foundry:{n:'Gießerei',ic:'🏭',cost:600,grow:1.18,d:'2 Eisenplatten + 1 Kohle → Stahl.',req:'found',up:1},
  terminal:{n:'Verkaufsterminal',ic:'💰',cost:500,grow:1.5,d:'Verkauft Items wie das Hauptquartier – überall baubar.',req:'term'},
  hub:{n:'Hauptquartier',ic:'🏢',cost:0,grow:1,d:'Verkauft alle gelieferten Items. Nimmt von allen Seiten an.'},
  bigminer:{n:'Großbohrer',ic:'🚜',cost:2500,grow:1.2,d:'Wie ein Bohrer, aber 3× so schnell. Auf Erz platzieren.',req:'bigminer',up:1},
  chest:{n:'Lagerkiste',ic:'📦',cost:30,grow:1.1,d:'Puffert bis zu 50 Items und gibt sie in Pfeilrichtung wieder aus.',req:'chest'},
  sorter:{n:'Sortierer',ic:'🎛️',cost:120,grow:1.08,d:'Filter-Item geht geradeaus, alles andere nach links/rechts. Anklicken zum Einstellen.',req:'sorter'},
};
const TYPES=Object.keys(BUILD), TI={}; TYPES.forEach((k,i)=>TI[k]=i);
const HOTBAR=['belt','miner','smelter','assembler','lab','splitter','sorter','chest','foundry','terminal','bigminer'];

const SKILLS=[
  {id:'core',n:'Grundlagen',d:'Der Anfang eurer Fabrik.',c:0,req:[],x:3,y:0},
  // Bergbau
  {id:'mine1',n:'Bohrer I',d:'+25% Bohrer-Tempo',c:5,req:['core'],x:0,y:1},
  {id:'mine2',n:'Bohrer II',d:'+35% Bohrer-Tempo',c:60,req:['mine1'],x:0,y:2},
  {id:'lucky',n:'Glücksbohrer',d:'+15% Chance auf doppeltes Erz',c:200,req:['mine2'],x:0,y:3},
  {id:'mine3',n:'Bohrer III',d:'+50% Bohrer-Tempo',c:900,req:['lucky'],x:0,y:4},
  {id:'bigminer',n:'Großbohrer',d:'Neues Gebäude: Großbohrer (3× Tempo)',c:2000,req:['mine3'],x:0,y:5},
  {id:'lucky2',n:'Glücksbohrer II',d:'+15% Chance auf doppeltes Erz',c:3000,req:['bigminer'],x:0,y:6},
  {id:'mine4',n:'Bohrer IV',d:'+75% Bohrer-Tempo',c:8000,req:['lucky2'],x:0,y:7},
  {id:'deepcore',n:'Tiefenbohrung',d:'Alle Bohrer +100% Tempo',c:40000,req:['mine4'],x:0,y:8},
  // Logistik
  {id:'belt1',n:'Förderband I',d:'+30% Bandtempo',c:8,req:['core'],x:1,y:1},
  {id:'split',n:'Verteiler',d:'Schaltet den Verteiler frei',c:12,req:['belt1'],x:1,y:2},
  {id:'belt2',n:'Förderband II',d:'+40% Bandtempo',c:80,req:['split'],x:1,y:3},
  {id:'chest',n:'Lagerkisten',d:'Neues Gebäude: Lagerkiste (Puffer)',c:100,req:['belt2'],x:1,y:4},
  {id:'sorter',n:'Sortierer',d:'Neues Gebäude: Sortierer mit Item-Filter',c:250,req:['chest'],x:1,y:5},
  {id:'belt3',n:'Förderband III',d:'+50% Bandtempo',c:700,req:['sorter'],x:1,y:6},
  {id:'storage',n:'Lagerhallen',d:'Maschinen & Kisten puffern doppelt so viel',c:900,req:['belt3'],x:1,y:7},
  {id:'belt4',n:'Förderband IV',d:'+60% Bandtempo',c:5000,req:['storage'],x:1,y:8},
  // Land
  {id:'land1',n:'Erschließung I',d:'Größeres Baugebiet (32×32)',c:20,req:['core'],x:2,y:1},
  {id:'land2',n:'Erschließung II',d:'Baugebiet 44×44',c:250,req:['land1'],x:2,y:2},
  {id:'land3',n:'Erschließung III',d:'Die ganze Karte (64×64)',c:2500,req:['land2'],x:2,y:4},
  {id:'cheap',n:'Massenproduktion',d:'Gebäudepreise steigen nur halb so schnell',c:3000,req:['land3'],x:2,y:6},
  {id:'upcheap',n:'Effizienz',d:'Maschinen-Upgrades 40% günstiger',c:2000,req:['cheap'],x:2,y:8},
  // Rezepte (Hauptlinie)
  {id:'asm',n:'Montage',d:'Montierer: Zahnrad & Draht',c:15,req:['core'],x:3,y:1},
  {id:'circ',n:'Elektronik',d:'Rezept: Schaltkreis',c:50,req:['asm'],x:3,y:2},
  {id:'found',n:'Gießerei',d:'Gießerei: Stahl aus Eisen + Kohle',c:150,req:['circ'],x:3,y:3},
  {id:'eng',n:'Motoren',d:'Rezept: Motor (Zahnrad, Stahl, Rohr)',c:400,req:['found','pipe'],x:3,y:4},
  {id:'proc',n:'Prozessoren',d:'Rezept: Prozessor',c:1200,req:['eng'],x:3,y:5},
  {id:'robot',n:'Robotik',d:'Rezept: Roboter',c:4000,req:['proc'],x:3,y:6},
  {id:'mega',n:'Megafabrik',d:'Alle Maschinen +100% Tempo',c:30000,req:['space','land3'],x:3,y:8},
  {id:'giga',n:'Gigafabrik',d:'Alle Maschinen nochmal +100% Tempo',c:150000,req:['mega'],x:3,y:9},
  // Rezepte (Nebenlinie)
  {id:'pipe',n:'Rohrleitungen',d:'Rezept: Rohr (aus Eisenplatte)',c:25,req:['asm'],x:4,y:2},
  {id:'frame',n:'Stahlbau',d:'Rezept: Stahlrahmen (Stahl + Ziegel)',c:300,req:['found'],x:4,y:4},
  {id:'chem',n:'Chemie',d:'Rezept: Batterie (Kupfer + Stahl)',c:600,req:['found'],x:4,y:5},
  {id:'solar',n:'Solartechnik',d:'Rezept: Solarmodul',c:2500,req:['chem','circ'],x:4,y:6},
  {id:'space',n:'Raumfahrt',d:'Rezept: Satellit – das ultimative Produkt',c:15000,req:['robot','solar','frame'],x:4,y:7},
  // Tempo
  {id:'smelt1',n:'Hochofen I',d:'+40% Schmelz-Tempo',c:25,req:['core'],x:5,y:1},
  {id:'asm1',n:'Präzision I',d:'+40% Montage-Tempo',c:120,req:['smelt1','asm'],x:5,y:2},
  {id:'smelt2',n:'Hochofen II',d:'+60% Schmelz- & Gieß-Tempo',c:500,req:['asm1'],x:5,y:3},
  {id:'asm2',n:'Präzision II',d:'+60% Montage-Tempo',c:1500,req:['smelt2'],x:5,y:4},
  {id:'smelt3',n:'Hochofen III',d:'+100% Schmelz- & Gieß-Tempo',c:2500,req:['asm2'],x:5,y:5},
  {id:'asm3',n:'Präzision III',d:'+100% Montage-Tempo',c:6000,req:['smelt3'],x:5,y:6},
  {id:'engineer',n:'Ingenieurskunst',d:'Maschinen bis Stufe 12 aufrüstbar',c:8000,req:['asm3'],x:5,y:7},
  {id:'recycle',n:'Sparsame Fertigung',d:'15% Chance, keine Zutaten zu verbrauchen',c:4000,req:['engineer'],x:5,y:8},
  {id:'double',n:'Doppelschicht',d:'10% Chance auf doppeltes Produkt',c:12000,req:['recycle'],x:5,y:9},
  // Wissenschaft
  {id:'rp1',n:'Wissenschaft I',d:'+50% Forschungspunkte',c:30,req:['core'],x:6,y:1},
  {id:'rp2',n:'Wissenschaft II',d:'+100% Forschungspunkte',c:400,req:['rp1'],x:6,y:3},
  {id:'grant',n:'Forschungsförderung',d:'Labore zahlen zusätzlich 25% des Item-Werts in $',c:800,req:['rp2'],x:6,y:4},
  {id:'rp3',n:'Wissenschaft III',d:'+150% Forschungspunkte',c:3000,req:['grant'],x:6,y:5},
  {id:'rp4',n:'Wissenschaft IV',d:'+200% Forschungspunkte',c:12000,req:['rp3'],x:6,y:7},
  {id:'nobel',n:'Nobelpreis',d:'+300% Forschungspunkte',c:60000,req:['rp4'],x:6,y:9},
  // Handel
  {id:'sell1',n:'Handel I',d:'+25% Verkaufswert',c:10,req:['core'],x:7,y:1},
  {id:'term',n:'Terminal',d:'Verkaufsterminals frei',c:40,req:['sell1'],x:7,y:2},
  {id:'sell2',n:'Handel II',d:'+50% Verkaufswert',c:300,req:['term'],x:7,y:3},
  {id:'market',n:'Marktanalyse',d:'Marktnachfrage zahlt ×3 statt ×2',c:600,req:['sell2'],x:7,y:4},
  {id:'sell3',n:'Handel III',d:'+100% Verkaufswert',c:2500,req:['market'],x:7,y:5},
  {id:'interest',n:'Zinsen',d:'+0,05% deines Geldes pro Sekunde (max. = Einkommen)',c:1500,req:['sell3'],x:7,y:6},
  {id:'sell4',n:'Handel IV',d:'+150% Verkaufswert',c:10000,req:['interest'],x:7,y:7},
  {id:'monopoly',n:'Monopol',d:'+300% Verkaufswert',c:80000,req:['sell4'],x:7,y:9},
];
const P_SKILLS=[
  {id:'p_start1',n:'Startkapital I',d:'Start mit $1.000',c:1,req:[],x:0,y:0},
  {id:'p_start2',n:'Startkapital II',d:'Start mit $25.000',c:4,req:['p_start1'],x:0,y:1},
  {id:'p_cheap',n:'Lieferverträge',d:'Alle Gebäude 50% günstiger',c:5,req:['p_start2'],x:0,y:2},
  {id:'p_rp0',n:'Startforschung',d:'Start mit 150 Forschungspunkten',c:1,req:[],x:1,y:0},
  {id:'p_auto',n:'Know-how',d:'Montage, Rohre, Elektronik, Band I & Verteiler sofort erforscht',c:3,req:['p_rp0'],x:1,y:1},
  {id:'p_land',n:'Grundbesitz',d:'Start mit Erschließung I & II',c:4,req:['p_auto'],x:1,y:2},
  {id:'p_sell',n:'Markenname',d:'+50% Verkaufswert',c:2,req:[],x:2,y:0},
  {id:'p_sell2',n:'Weltmarke',d:'+100% Verkaufswert',c:8,req:['p_sell'],x:2,y:1},
  {id:'p_quest',n:'Investoren',d:'Ziel-Belohnungen ×3',c:3,req:['p_sell2'],x:2,y:2},
  {id:'p_market',n:'Börsenwissen',d:'Nachfrage-Boni doppelt so stark',c:5,req:['p_quest'],x:2,y:3},
  {id:'p_speed',n:'Patent-Motoren',d:'Alle Maschinen +25%',c:2,req:[],x:3,y:0},
  {id:'p_speed2',n:'Industrie 4.0',d:'Alle Maschinen +50%',c:8,req:['p_speed'],x:3,y:1},
  {id:'p_belt',n:'Patent-Bänder',d:'+25% Bandtempo',c:3,req:['p_speed2'],x:3,y:2},
  {id:'p_rp',n:'Uni-Kooperation',d:'+50% Forschungspunkte',c:2,req:[],x:4,y:0},
  {id:'p_rp2',n:'Forschungscampus',d:'+100% Forschungspunkte',c:8,req:['p_rp'],x:4,y:1},
  {id:'p_offline',n:'Nachtschicht',d:'Offline-Fortschritt bis 8 Std.',c:2,req:[],x:5,y:0},
];
const PSK={}; P_SKILLS.forEach(s=>PSK[s.id]=s);
const SK={}; SKILLS.forEach(s=>SK[s.id]=s);

const del=i=>(S.stats.del[i]||0);
const QUESTS=[
  {d:'Baue einen Bohrer auf ein Erzfeld',p:()=>[COUNTS.miner||0,1],rw:25},
  {d:'Liefere Eisenerz ans Hauptquartier',p:()=>[del('iron_ore'),15],rw:40},
  {d:'Schmelze Eisenplatten (Bohrer → Ofen → HQ)',p:()=>[del('iron_plate'),10],rw:80},
  {d:'Baue ein Labor & sammle Forschung',p:()=>[S.rpTotal,5],rw:100},
  {d:'Erforsche „Montage" (Taste T)',p:()=>[sk('asm'),1],rw:150},
  {d:'Liefere Zahnräder',p:()=>[del('gear'),30],rw:400},
  {d:'Liefere Rohre',p:()=>[del('pipe'),30],rw:500},
  {d:'Liefere Schaltkreise',p:()=>[del('circuit'),25],rw:1500},
  {d:'Liefere Stahl',p:()=>[del('steel'),25],rw:4000},
  {d:'Liefere Motoren',p:()=>[del('engine'),20],rw:12000},
  {d:'Liefere Stahlrahmen',p:()=>[del('frame'),20],rw:15000},
  {d:'Liefere Batterien',p:()=>[del('battery'),20],rw:15000},
  {d:'Liefere Prozessoren',p:()=>[del('processor'),15],rw:40000},
  {d:'Liefere Solarmodule',p:()=>[del('solar'),15],rw:60000},
  {d:'Liefere Roboter',p:()=>[del('robot'),25],rw:150000},
  {d:'Schickt 3 Satelliten ins All – der große Sieg!',p:()=>[del('satellite'),3],rw:1000000},
];

// ============================================================ UTIL
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;}}
function fmt(n){
  if(n<1000) return n<10?(Math.floor(n*10)/10).toString():Math.floor(n).toString();
  const u=['K','M','B','T','Qa','Qi'];let i=-1;while(n>=1000&&i<u.length-1){n/=1000;i++;}
  return n.toFixed(n<10?2:n<100?1:0)+u[i];
}
const money=n=>'$'+fmt(n);
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function fmtTime(s){s=Math.floor(s);const h=Math.floor(s/3600),m=Math.floor(s%3600/60);return h?`${h} Std. ${m} Min.`:`${m} Min. ${s%60} Sek.`;}

// ============================================================ STATE
let S=null, ORE=null;
const grid=new Int32Array(W*H); const BY=new Map(); let COUNTS={};
let structVer=0, tickNo=0, lastTickAt=performance.now();
let isHost=true, running=false;

const sk=id=>S&&S.skills[id]?1:0;
const pk=id=>S&&S.ps&&S.ps[id]?1:0;
const patM=()=>1+.05*((S&&S.patTot)||0);
const megaM=()=>(1+sk('mega')+sk('giga'))*(1+.25*pk('p_speed')+.5*pk('p_speed2'));
const minerM=()=>(1+.25*sk('mine1')+.35*sk('mine2')+.5*sk('mine3')+.75*sk('mine4')+1*sk('deepcore'))*megaM();
const beltSpd=()=>1.6*(1+.3*sk('belt1')+.4*sk('belt2')+.5*sk('belt3')+.6*sk('belt4'))*(1+.25*pk('p_belt'));
const smeltM=()=>(1+.4*sk('smelt1')+.6*sk('smelt2')+1*sk('smelt3'))*megaM();
const asmM=()=>(1+.4*sk('asm1')+.6*sk('asm2')+1*sk('asm3'))*megaM();
const sellM=()=>(1+.25*sk('sell1')+.5*sk('sell2')+1*sk('sell3')+1.5*sk('sell4')+3*sk('monopoly'))*patM()*(1+.5*pk('p_sell')+1*pk('p_sell2'));
const rpM=()=>(1+.5*sk('rp1')+1*sk('rp2')+1.5*sk('rp3')+2*sk('rp4')+3*sk('nobel'))*patM()*(1+.5*pk('p_rp')+1*pk('p_rp2'));
function mktMult(item){if(!S||!S.mkt||S.mkt.i!==item)return 1;const base=sk('market')?3:2;return 1+(base-1)*(pk('p_market')?2:1);}
function patGain(){return Math.floor(Math.sqrt(((S&&S.runEarn)||0)/100000));}
const luckC=()=>.15*sk('lucky')+.15*sk('lucky2');
const outCap=()=>sk('storage')?12:6;
const maxLvl=()=>sk('engineer')?12:8;
const areaR=()=>AREA[sk('land1')+sk('land2')+sk('land3')];
const lvlM=b=>1+.5*(b.lvl-1);
function inArea(x,y){const a=areaR();return x>=CX-a&&x<CX+a&&y>=CY-a&&y<CY+a;}
function costOf(t){const g=sk('cheap')?1+(BUILD[t].grow-1)*.5:BUILD[t].grow;return Math.max(1,Math.round(BUILD[t].cost*Math.pow(g,COUNTS[t]||0)*(pk('p_cheap')?.5:1)));}
function upCost(b){return Math.round(BUILD[b.t].cost*4*Math.pow(2,b.lvl-1)*(sk('upcheap')?.6:1));}
function recUnlocked(r){return !r.req||sk(r.req);}
function machineSpeed(b){return lvlM(b)*(b.t==='assembler'?asmM():smeltM());}
function minerRate(b){return .8*lvlM(b)*minerM()*(b.t==='bigminer'?3:1);}
const chestCap=()=>sk('storage')?100:50;
function countArr(a){const o={};for(const k of a)o[k]=(o[k]||0)+1;return o;}

function genOre(seed){
  const rnd=mulberry32(seed), ore=new Uint8Array(W*H), patches=[];
  const base=rnd()*Math.PI*2;
  [[1,6],[2,7],[4,8.5],[3,9.5]].forEach(([t,d],i)=>{const a=base+i*Math.PI/2+(rnd()-.5)*.6;patches.push({t,x:CX+Math.cos(a)*d,y:CY+Math.sin(a)*d,r:2.3+rnd()*.6});});
  for(let i=0;i<24;i++){const a=rnd()*Math.PI*2,d=13+rnd()*17;patches.push({t:1+Math.floor(rnd()*4),x:CX+Math.cos(a)*d,y:CY+Math.sin(a)*d,r:2+rnd()*2.6});}
  for(const p of patches){
    for(let y=Math.floor(p.y-p.r-1);y<=p.y+p.r+1;y++)for(let x=Math.floor(p.x-p.r-1);x<=p.x+p.r+1;x++){
      const v=rnd();
      if(x<0||y<0||x>=W||y>=H) continue;
      if(Math.abs(x-CX)<=2&&Math.abs(y-CY)<=2) continue;
      if(Math.hypot(x+.5-p.x,y+.5-p.y)<p.r*(.75+.35*v)) ore[x+y*W]=p.t;
    }
  }
  return ore;
}

function newB(o){return Object.assign({id:0,t:'belt',x:0,y:0,r:0,lvl:1,item:null,ip:0,prog:0,rec:null,inv:{},out:[],paid:0,rr:0,ent:0,busy:0,st:'',mv:-1,flt:null},o);}
function markGrid(b,v){if(b.t==='hub'){for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)grid[(b.x+dx)+(b.y+dy)*W]=v;}else grid[b.x+b.y*W]=v;}
function rebuildIndex(){grid.fill(0);BY.clear();COUNTS={};for(const b of S.b){BY.set(b.id,b);COUNTS[b.t]=(COUNTS[b.t]||0)+1;markGrid(b,b.id);}structVer++;}
function addB(o){const b=newB(o);b.id=S.nid++;if(b.t==='assembler'&&!b.rec)b.rec='gear';S.b.push(b);BY.set(b.id,b);COUNTS[b.t]=(COUNTS[b.t]||0)+1;markGrid(b,b.id);structVer++;return b;}
function removeB(b){const i=S.b.indexOf(b);if(i>=0)S.b.splice(i,1);BY.delete(b.id);COUNTS[b.t]--;markGrid(b,0);structVer++;}
function bAt(x,y){if(x<0||y<0||x>=W||y>=H)return null;const id=grid[x+y*W];return id?BY.get(id):null;}

function freshState(keep){
  keep=keep||{};
  const seed=(Math.random()*2**31)|0;
  S={v:1,seed,money:60,rp:0,rpTotal:0,skills:{core:1},nid:1,quest:0,qd:{},time:keep.time||0,stats:{del:{}},b:[],rt:{m:0,r:0},won:keep.won||0,
     pat:keep.pat||0,patTot:keep.patTot||0,ps:keep.ps||{},pre:keep.pre||0,runEarn:0,mkt:null};
  if(pk('p_start1'))S.money=1000;
  if(pk('p_start2'))S.money=25000;
  if(pk('p_rp0'))S.rp=150;
  if(pk('p_auto'))['asm','pipe','circ','belt1','split'].forEach(k=>S.skills[k]=1);
  if(pk('p_land'))['land1','land2'].forEach(k=>S.skills[k]=1);
  ORE=genOre(seed); rebuildIndex();
  addB({t:'hub',x:CX,y:CY,r:0});
}
function newGame(){freshState(null);}

// ---------- serialization
function invSer(inv){const a=[];for(const k in inv)if(inv[k])a.push(IK[k],inv[k]);return a;}
function invDe(a){const o={};for(let i=0;i<a.length;i+=2)o[IKEYS[a[i]]]=a[i+1];return o;}
function serB(b){return [b.id,TI[b.t],b.x,b.y,b.r,b.lvl,b.item?IK[b.item]:-1,Math.round(b.ip*1000)/1000,Math.round(b.prog*1000)/1000,b.rec?RK[b.rec]:-1,invSer(b.inv),b.out.map(i=>IK[i]),b.paid,b.rr,b.ent,b.busy,b.flt?IK[b.flt]:-1];}
function deB(a){return newB({id:a[0],t:TYPES[a[1]],x:a[2],y:a[3],r:a[4],lvl:a[5],item:a[6]<0?null:IKEYS[a[6]],ip:a[7],prog:a[8],rec:a[9]<0?null:RKEYS[a[9]],inv:invDe(a[10]),out:a[11].map(i=>IKEYS[i]),paid:a[12],rr:a[13],ent:a[14],busy:a[15],flt:(a[16]!=null&&a[16]>=0)?IKEYS[a[16]]:null});}
function serialize(){return {v:1,seed:S.seed,money:S.money,rp:S.rp,rpTotal:S.rpTotal,skills:S.skills,nid:S.nid,quest:S.quest,qd:S.qd||{},time:S.time,stats:S.stats,rt:S.rt,won:S.won,mkt:S.mkt||null,pat:S.pat||0,patTot:S.patTot||0,ps:S.ps||{},pre:S.pre||0,runEarn:S.runEarn||0,b:S.b.map(serB)};}
function deser(o){const s=Object.assign({},o);s.b=o.b.map(deB);s.stats=s.stats||{del:{}};s.rt=s.rt||{m:0,r:0};s.qd=s.qd||{};s.ps=s.ps||{};s.pat=s.pat||0;s.patTot=s.patTot||0;s.pre=s.pre||0;s.runEarn=s.runEarn||0;return s;}

// ============================================================ SIMULATION
function sell(item){const v=ITEMS[item].v*sellM()*mktMult(item);S.money+=v;earnAcc+=v;S.runEarn=(S.runEarn||0)+v;S.stats.del[item]=(S.stats.del[item]||0)+1;hubPulse=1;}
function research(item){const v=ITEMS[item].rp*rpM();S.rp+=v;S.rpTotal+=v;rpAcc+=v;
  if(sk('grant')){const m=ITEMS[item].v*sellM()*.25;S.money+=m;earnAcc+=m;S.runEarn=(S.runEarn||0)+m;}S.stats.del[item]=(S.stats.del[item]||0)+1;}
function machineNeed(b,item){
  if(b.t==='assembler'){const r=RECIPES[b.rec];return r&&recUnlocked(r)?(r.in[item]||0):0;}
  let n=0;for(const k of RKEYS){const r=RECIPES[k];if(r.m===b.t&&r.in[item]&&recUnlocked(r))n=Math.max(n,r.in[item]);}return n;
}
function pushTo(x,y,item,dir){
  const b=bAt(x,y);if(!b)return false;
  switch(b.t){
    case 'belt': if(b.item!==null||b.r===(dir+2)%4)return false; b.item=item;b.ip=(b.r===dir)?0:.5;b.mv=tickNo;return true;
    case 'splitter':case 'sorter': if(b.item!==null)return false; b.item=item;b.ent=dir;b.mv=tickNo;return true;
    case 'chest': if(b.out.length>=chestCap())return false; b.out.push(item);return true;
    case 'smelter':case 'foundry':case 'assembler':{
      const need=machineNeed(b,item);if(!need)return false;
      if((b.inv[item]||0)>=Math.max(4,need*3)*(sk('storage')?2:1))return false;
      b.inv[item]=(b.inv[item]||0)+1;return true;}
    case 'hub':case 'terminal': sell(item);return true;
    case 'lab': research(item);return true;
  }
  return false;
}
function flush(b){if(b.out.length&&pushTo(b.x+DX[b.r],b.y+DY[b.r],b.out[0],b.r))b.out.shift();}
function hasIn(b,r){for(const k in r.in)if((b.inv[k]||0)<r.in[k])return false;return true;}
function craft(b,dt){
  if(!b.busy){
    let key=null;
    if(b.t==='assembler'){const r=RECIPES[b.rec];if(r&&recUnlocked(r)&&hasIn(b,r))key=b.rec;}
    else{for(const k of RKEYS){const r=RECIPES[k];if(r.m===b.t&&recUnlocked(r)&&hasIn(b,r)){key=k;break;}}}
    if(!key){b.st='input';return;}
    const r=RECIPES[key];if(!(sk('recycle')&&Math.random()<.15))for(const k in r.in)b.inv[k]-=r.in[k];
    b.busy=1;b.prog=0;b.rec=key;
  }
  const r=RECIPES[b.rec];if(!r){b.busy=0;return;}
  if(b.prog<1){b.prog=Math.min(1,b.prog+dt*machineSpeed(b)/r.t);b.st='work';}
  if(b.prog>=1){
    let n=0;for(const k in r.out)n+=r.out[k];
    if(b.out.length+n<=outCap()){const dm=(sk('double')&&Math.random()<.1&&b.out.length+2*n<=outCap())?2:1;for(const k in r.out)for(let i=0;i<r.out[k]*dm;i++)b.out.push(k);b.busy=0;b.prog=0;if(b.t!=='assembler')b.rec=null;}
    else b.st='blocked';
  }
}
function tick(dt){
  tickNo++;
  const bs=beltSpd();
  for(const b of S.b){
    switch(b.t){
      case 'belt':
        if(b.item!==null){
          if(b.mv!==tickNo)b.ip=Math.min(1,b.ip+bs*dt);
          if(b.ip>=1&&pushTo(b.x+DX[b.r],b.y+DY[b.r],b.item,b.r)){b.item=null;b.ip=0;}
        }
        break;
      case 'miner':case 'bigminer':{
        const o=ORE[b.x+b.y*W];
        if(!o){b.st='noore';break;}
        if(b.out.length>=outCap())b.st='blocked';
        else{
          b.st='work';b.prog+=dt*minerRate(b);
          while(b.prog>=1&&b.out.length<outCap()){b.prog-=1;b.out.push(ORE_ITEM[o]);if(Math.random()<luckC()&&b.out.length<outCap())b.out.push(ORE_ITEM[o]);}
        }
        flush(b);break;}
      case 'smelter':case 'foundry':case 'assembler': craft(b,dt);flush(b);break;
      case 'splitter':
        if(b.item!==null&&b.mv!==tickNo){
          for(let k=0;k<4;k++){const d=(b.rr+k)%4;if(d===(b.ent+2)%4)continue;
            if(pushTo(b.x+DX[d],b.y+DY[d],b.item,d)){b.item=null;b.rr=(d+1)%4;break;}}
        }
        break;
      case 'sorter':
        if(b.item!==null&&b.mv!==tickNo){
          const ds=b.flt?(b.item===b.flt?[b.r]:[(b.r+1)%4,(b.r+3)%4]):[b.r,(b.r+1)%4,(b.r+3)%4];
          for(let k=0;k<ds.length;k++){const j=(b.rr+k)%ds.length,d=ds[j];if(d===(b.ent+2)%4)continue;
            if(pushTo(b.x+DX[d],b.y+DY[d],b.item,d)){b.item=null;b.rr=(j+1)%ds.length;break;}}
        }
        break;
      case 'chest': flush(b);break;
    }
  }
  S.time+=dt;
}

// ============================================================ ACTIONS (host authoritative)
function applyAction(a,pid){
  const P=players[pid]||{name:'?'};
  switch(a.k){
    case 'build':{
      const t=a.t,def=BUILD[t];if(!def||t==='hub')return;
      const x=a.x|0,y=a.y|0,r=((a.r|0)%4+4)%4;
      if(def.req&&!sk(def.req))return 'Noch nicht erforscht';
      if(!inArea(x,y))return 'Außerhalb des Baugebiets – erforsche „Erschließung"';
      const ex=bAt(x,y);
      if(ex){if(ex.t===t){if(ex.r!==r){ex.r=r;structVer++;}return;}return 'Platz belegt';}
      if((t==='miner'||t==='bigminer')&&!ORE[x+y*W])return 'Bohrer müssen auf Erz stehen';
      const c=costOf(t);if(S.money<c)return 'Nicht genug Geld ('+money(c)+')';
      S.money-=c;const nb=addB({t,x,y,r,paid:c});
      if(t==='assembler'){const rr=RECIPES[a.rec];if(rr&&rr.m==='assembler'&&recUnlocked(rr))nb.rec=a.rec;}
      if(t==='sorter'&&ITEMS[a.f])nb.flt=a.f;
      return;}
    case 'rm':{const b=bAt(a.x,a.y);if(!b||b.t==='hub')return;S.money+=b.paid;removeB(b);return;}
    case 'rot':{const b=BY.get(a.id);if(b&&b.t!=='hub'){b.r=(b.r+1)%4;structVer++;}return;}
    case 'up':{const b=BY.get(a.id);if(!b||!BUILD[b.t].up)return;if(b.lvl>=maxLvl())return 'Maximale Stufe';
      const c=upCost(b);if(S.money<c)return 'Nicht genug Geld ('+money(c)+')';S.money-=c;b.lvl++;structVer++;return;}
    case 'rec':{const b=BY.get(a.id);const r=RECIPES[a.rec];if(!b||b.t!=='assembler'||!r||r.m!=='assembler')return;
      if(!recUnlocked(r))return 'Rezept noch nicht erforscht';if(b.rec===a.rec)return;
      b.rec=a.rec;b.inv={};b.busy=0;b.prog=0;return;}
    case 'res':{const s=SK[a.id];if(!s||S.skills[s.id])return;if(!s.req.every(q=>S.skills[q]))return 'Voraussetzungen fehlen';
      if(S.rp<s.c)return 'Nicht genug Forschungspunkte';S.rp-=s.c;S.skills[s.id]=1;
      hostToast(`🔬 ${P.name} hat „${s.n}" erforscht!`,'good','res');return;}
    case 'flt':{const b=BY.get(a.id);if(!b||b.t!=='sorter')return;b.flt=ITEMS[a.f]?a.f:null;return;}
    case 'pbuy':{const s=PSK[a.id];if(!s||S.ps[s.id])return;if(!s.req.every(q=>S.ps[q]))return 'Voraussetzungen fehlen';
      if((S.pat||0)<s.c)return 'Nicht genug Patente';S.pat-=s.c;S.ps[s.id]=1;
      hostToast(`🏛️ ${P.name} hat das Patent „${s.n}" gekauft!`,'good','res');return;}
    case 'prest':{const g=patGain();if(g<1)return 'Ihr habt in dieser Runde noch zu wenig verdient';
      freshState({pat:(S.pat||0)+g,patTot:(S.patTot||0)+g,ps:S.ps||{},pre:(S.pre||0)+1,time:S.time,won:S.won});
      hostToast(`🏛️ ${P.name} hat die Firma neu gegründet! +${g} Patente – neue Karte, neues Glück.`,'good','quest');return;}
  }
}
function act(a){
  if(isHost){const e=applyAction(a,'host');if(e){toast(e,'err');sfx('err');}else{sendSoon=true;}}
  else if(hostConn&&hostConn.open)hostConn.send({t:'act',a});
}

// ============================================================ NETWORK
let peer=null,conns=[],hostConn=null,myPid='host',roomCode='',netStatus='';
let players={};
const PCOLORS=[0xff8c1a,0x3fa9f5,0x7ed957,0xe056fd,0xf5d33f,0xff5c7a];
let sendSoon=false,netTimer=0,curTimer=0;
function randCode(){const c='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let s='';for(let i=0;i<5;i++)s+=c[Math.floor(Math.random()*c.length)];return s;}
function myName(){return ($('inName').value.trim()||'Spieler').slice(0,14);}

function startHostNet(){
  if(typeof Peer==='undefined'){netStatus='offline';renderRoom();return;}
  roomCode=randCode();netStatus='connecting';renderRoom();
  try{peer=new Peer(PREFIX+roomCode.toLowerCase(),{debug:0});}catch(e){netStatus='offline';renderRoom();return;}
  peer.on('open',()=>{netStatus='online';renderRoom();});
  peer.on('error',e=>{
    if(e.type==='unavailable-id'){peer.destroy();startHostNet();return;}
    if(e.type==='network'||e.type==='server-error'||e.type==='socket-error'||e.type==='browser-incompatible'){netStatus='offline';renderRoom();}
  });
  peer.on('disconnected',()=>{try{peer.reconnect();}catch(e){}});
  peer.on('connection',conn=>{
    conn.on('data',d=>onHostData(conn,d));
    conn.on('close',()=>{conns=conns.filter(c=>c!==conn);if(conn.pid&&players[conn.pid]){hostToast(`👋 ${players[conn.pid].name} hat das Spiel verlassen`);delete players[conn.pid];}renderRoom();});
    conn.on('error',()=>{});
  });
}
function onHostData(conn,d){
  if(!d||typeof d!=='object')return;
  if(d.t==='hello'){
    const pid='p'+Math.random().toString(36).slice(2,8);conn.pid=pid;
    const used=Object.values(players).map(p=>p.color);
    const color=PCOLORS.find(c=>!used.includes(c))||PCOLORS[1];
    players[pid]={name:String(d.name||'Kollege').slice(0,14),color,x:0,z:0,tx:-1,ty:-1};
    conns.push(conn);
    conn.send({t:'init',s:serialize(),pid,p:players});
    hostToast(`🎉 ${players[pid].name} ist beigetreten!`,'good','join');renderRoom();
    return;
  }
  if(!conn.pid||!players[conn.pid])return;
  if(d.t==='act'&&d.a){const e=applyAction(d.a,conn.pid);if(e)conn.send({t:'toast',m:e,k:'err'});else sendSoon=true;}
  else if(d.t==='cur'){const p=players[conn.pid];p.x=+d.x||0;p.z=+d.z||0;p.tx=d.tx|0;p.ty=d.ty|0;}
  else if(d.t==='chat'){chatAll(conn.pid,String(d.m||'').slice(0,120));}
}
function broadcast(m){for(const c of conns)if(c.open){try{c.send(m);}catch(e){}}}
function hostToast(m,k,snd){toast(m,k);if(snd)sfx(snd);broadcast({t:'toast',m,k,s:snd});}
function chatAll(pid,m){if(!m)return;const p=players[pid];if(!p)return;const msg={t:'chat',n:p.name,c:p.color,m};showChat(msg);broadcast(msg);}

function joinGame(code){
  if(typeof Peer==='undefined'){$('menuMsg').textContent='PeerJS konnte nicht geladen werden – Internetverbindung prüfen.';return;}
  code=code.trim().toUpperCase();if(code.length<5){$('menuMsg').textContent='Bitte den 5-stelligen Raum-Code eingeben.';return;}
  $('menuMsg').textContent='Verbinde mit '+code+' …';isHost=false;roomCode=code;
  peer=new Peer({debug:0});
  const to=setTimeout(()=>{if(!running){$('menuMsg').textContent='Keine Antwort vom Host. Code richtig? Läuft das Spiel beim Host?';try{peer.destroy();}catch(e){}}},15000);
  peer.on('open',()=>{
    hostConn=peer.connect(PREFIX+code.toLowerCase(),{reliable:true});
    hostConn.on('open',()=>hostConn.send({t:'hello',name:myName()}));
    hostConn.on('data',onClientData);
    hostConn.on('close',()=>{if(running){alert('Verbindung zum Host verloren.');location.reload();}});
  });
  peer.on('error',e=>{clearTimeout(to);if(!running)$('menuMsg').textContent=e.type==='peer-unavailable'?'Raum nicht gefunden – Code prüfen.':'Verbindungsfehler: '+e.type;});
}
function onClientData(d){
  if(!d||typeof d!=='object')return;
  if(d.t==='init'){
    S=deser(d.s);ORE=genOre(S.seed);rebuildIndex();myPid=d.pid;players=d.p||{};netStatus='client';
    startGame();
  }else if(d.t==='snap'){
    if(!running)return;const ns=d.s.seed!==S.seed;S=deser(d.s);if(ns)ORE=genOre(S.seed);rebuildIndex();
    const mine=players[myPid];players=d.p||players;if(mine&&players[myPid]){players[myPid].x=mine.x;players[myPid].z=mine.z;}
    renderRoom();
  }else if(d.t==='toast'){toast(d.m,d.k);if(d.s)sfx(d.s);}
  else if(d.t==='chat')showChat(d);
  else if(d.t==='win')showWin();
}

// ============================================================ THREE SETUP
const renderer=new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputEncoding=THREE.sRGBEncoding;
document.body.prepend(renderer.domElement);
const canvas=renderer.domElement;
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x9fd0ee);
scene.fog=new THREE.Fog(0x9fd0ee,55,130);
const camera=new THREE.PerspectiveCamera(48,innerWidth/innerHeight,.1,400);
const hemi=new THREE.HemisphereLight(0xdff1ff,0x4a5a32,.75);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xfff2dd,1.05);sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);const sc=sun.shadow.camera;sc.left=-28;sc.right=28;sc.top=28;sc.bottom=-28;sc.near=1;sc.far=120;sun.shadow.bias=-.0006;
scene.add(sun);scene.add(sun.target);
addEventListener('resize',()=>{renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();});

const MATC={};
function M(c,o){const k=c+JSON.stringify(o||{});if(!MATC[k])MATC[k]=new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.75,metalness:.08},o||{}));return MATC[k];}
const GEOC={};
function G(k,f){return GEOC[k]||(GEOC[k]=f());}
const box=(w,h,d)=>G('b'+w+'_'+h+'_'+d,()=>new THREE.BoxGeometry(w,h,d));
const cyl=(a,b,h,s=12)=>G('c'+a+'_'+b+'_'+h+'_'+s,()=>new THREE.CylinderGeometry(a,b,h,s));
function part(geo,mat,x,y,z,parent,shadow=true){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=shadow;m.receiveShadow=true;parent.add(m);return m;}

const beltCanvas=document.createElement('canvas');beltCanvas.width=64;beltCanvas.height=64;
{const g=beltCanvas.getContext('2d');g.fillStyle='#2a2e35';g.fillRect(0,0,64,64);g.strokeStyle='#3a3f48';g.lineWidth=2;for(let i=0;i<64;i+=8){g.beginPath();g.moveTo(i,0);g.lineTo(i,64);g.stroke();}
 g.strokeStyle='rgba(242,182,28,.75)';g.lineWidth=7;g.lineCap='round';g.beginPath();g.moveTo(20,14);g.lineTo(40,32);g.lineTo(20,50);g.stroke();}
const beltTex=new THREE.CanvasTexture(beltCanvas);beltTex.wrapS=beltTex.wrapT=THREE.RepeatWrapping;beltTex.repeat.set(2,1);beltTex.encoding=THREE.sRGBEncoding;
const beltMat=new THREE.MeshStandardMaterial({map:beltTex,roughness:.9});
const MAT={
  dark:M(0x2b2f36),wood:M(0x8b5a2b),rail:M(0x4a505a,{metalness:.4,roughness:.5}),yellow:M(0xf2b61c),gray:M(0x707883,{metalness:.3}),
  brick:M(0x9c4a32),blue:M(0x2e6bb5),steel:M(0x4b4f57,{metalness:.3}),orange:M(0xc0631d),white:M(0xe8edf2),
  green:M(0x1e9e58),concrete:M(0x9aa3ad),navy:M(0x34495e),gold:M(0xffcc33,{metalness:.6,roughness:.3,emissive:0x553300}),
  arrow:new THREE.MeshBasicMaterial({color:0xffffff}),
  glowOn:new THREE.MeshBasicMaterial({color:0xffa13a}),glowOff:M(0x3a2a22),
  screen:new THREE.MeshBasicMaterial({color:0x7ef0ff}),
  glass:new THREE.MeshStandardMaterial({color:0x9fe8ff,transparent:true,opacity:.35,roughness:.1,metalness:.1,depthWrite:false}),
  core:new THREE.MeshBasicMaterial({color:0xc07cff}),
  ring:new THREE.MeshBasicMaterial({color:0xffd24a}),
  win:new THREE.MeshBasicMaterial({color:0xffe9a8}),
};
const LIGHT={work:new THREE.MeshBasicMaterial({color:0x4cff6a}),input:new THREE.MeshBasicMaterial({color:0xffd23a}),blocked:new THREE.MeshBasicMaterial({color:0xff4a3a}),noore:new THREE.MeshBasicMaterial({color:0xff4a3a}),'':new THREE.MeshBasicMaterial({color:0x666666})};

function addArrow(g,y){const a=new THREE.Mesh(G('arrow',()=>{const c=new THREE.ConeGeometry(.1,.22,8);c.rotateZ(-Math.PI/2);return c;}),MAT.arrow);a.position.set(.5,y,0);g.add(a);return a;}
function addLight(g,x,y,z){const l=new THREE.Mesh(G('lamp',()=>new THREE.SphereGeometry(.07,8,6)),LIGHT['']);l.position.set(x,y,z);g.add(l);g.userData.light=l;}
function mkBuilding(t,lvl){
  const g=new THREE.Group();g.userData.spin=[];g.userData.smoke=[];
  switch(t){
    case 'belt':{
      part(box(1,.06,.84),MAT.dark,0,.03,0,g,false);
      part(box(1,.12,.08),MAT.rail,0,.06,.44,g,false);part(box(1,.12,.08),MAT.rail,0,.06,-.44,g,false);
      const top=new THREE.Mesh(G('beltTop',()=>new THREE.PlaneGeometry(1,.8)),beltMat);top.rotation.x=-Math.PI/2;top.position.y=.065;top.receiveShadow=true;g.add(top);
      break;}
    case 'miner':{
      part(box(.9,.3,.9),MAT.yellow,0,.15,0,g);
      const head=part(cyl(.3,.36,.1,10),MAT.dark,0,.34,0,g);g.userData.spin.push([head,'y',4]);
      part(box(.56,.4,.56),MAT.gray,0,.58,0,g);
      part(cyl(.05,.05,.55,8),MAT.dark,0,1.05,0,g);
      const sp=new THREE.Group();sp.position.y=1.3;g.add(sp);part(box(.55,.05,.08),MAT.orange,0,0,0,sp);part(box(.08,.05,.55),MAT.orange,0,0,0,sp);g.userData.spin.push([sp,'y',7]);
      addArrow(g,.25);addLight(g,.2,.82,.2);break;}
    case 'smelter':{
      part(box(.9,.75,.9),MAT.brick,0,.375,0,g);part(box(.95,.08,.95),MAT.dark,0,.79,0,g);
      const ch=part(cyl(.1,.13,.55,10),MAT.gray,-.22,1.08,-.22,g);g.userData.smoke.push(ch);
      g.userData.glow=part(box(.06,.24,.4),MAT.glowOff,.45,.24,0,g,false);
      addArrow(g,.56);addLight(g,.25,.86,.25);break;}
    case 'assembler':{
      part(box(.92,.2,.92),MAT.dark,0,.1,0,g);part(box(.8,.5,.8),MAT.blue,0,.45,0,g);
      const gr=new THREE.Group();gr.position.y=.74;g.add(gr);part(cyl(.2,.2,.08,10),MAT.gray,0,0,0,gr);
      for(let i=0;i<6;i++){const tth=part(box(.1,.08,.1),MAT.gray,Math.cos(i*Math.PI/3)*.24,0,Math.sin(i*Math.PI/3)*.24,gr);tth.rotation.y=-i*Math.PI/3;}
      g.userData.spin.push([gr,'y',2.5]);
      part(box(.04,.18,.42),MAT.screen,.41,.45,0,g,false);
      addArrow(g,.3);addLight(g,.3,.75,.3);break;}
    case 'foundry':{
      part(box(.92,.9,.92),MAT.steel,0,.45,0,g);part(box(.95,.1,.95),MAT.orange,0,.7,0,g);
      g.userData.smoke.push(part(cyl(.09,.11,.6,10),MAT.dark,-.24,1.2,-.24,g));g.userData.smoke.push(part(cyl(.09,.11,.6,10),MAT.dark,.18,1.2,-.24,g));
      g.userData.glow=part(box(.06,.26,.46),MAT.glowOff,.46,.28,0,g,false);
      addArrow(g,.55);addLight(g,.3,.96,.3);break;}
    case 'lab':{
      part(box(.9,.25,.9),MAT.white,0,.125,0,g);
      const c=part(G('labcore',()=>new THREE.IcosahedronGeometry(.15,0)),MAT.core,0,.45,0,g,false);g.userData.spin.push([c,'y',1.5]);g.userData.always=true;
      const d=new THREE.Mesh(G('dome',()=>new THREE.SphereGeometry(.38,18,10,0,Math.PI*2,0,Math.PI/2)),MAT.glass);d.position.y=.25;g.add(d);
      break;}
    case 'splitter':{
      part(box(.9,.18,.9),MAT.yellow,0,.09,0,g);part(box(.6,.06,.6),MAT.dark,0,.2,0,g);
      for(let i=0;i<4;i++){const ag=new THREE.Group();ag.rotation.y=-i*Math.PI/2;g.add(ag);const a=addArrow(ag,.22);a.position.x=.36;a.scale.setScalar(.8);}
      break;}
    case 'terminal':{
      part(box(.9,.15,.9),MAT.dark,0,.075,0,g);part(box(.5,.8,.5),MAT.green,0,.55,0,g);
      part(box(.02,.3,.38),MAT.screen,.26,.65,0,g,false);
      const coin=part(G('coin',()=>{const c=new THREE.CylinderGeometry(.16,.16,.04,16);c.rotateX(Math.PI/2);return c;}),MAT.gold,0,1.18,0,g);g.userData.spin.push([coin,'y',2]);g.userData.always=true;
      break;}
    case 'bigminer':{
      part(box(.96,.34,.96),MAT.orange,0,.17,0,g);
      const head=part(cyl(.4,.44,.12,12),MAT.dark,0,.4,0,g);g.userData.spin.push([head,'y',8]);
      part(box(.7,.55,.7),MAT.steel,0,.72,0,g);
      for(const sx of [-.2,.2]){const tw=new THREE.Group();tw.position.set(sx,1.15,0);g.add(tw);part(cyl(.05,.05,.35,8),MAT.dark,0,0,0,tw);const sp=new THREE.Group();sp.position.y=.2;tw.add(sp);part(box(.36,.04,.06),MAT.yellow,0,0,0,sp);g.userData.spin.push([sp,'y',10]);}
      addArrow(g,.28);addLight(g,.28,1.02,.28);break;}
    case 'chest':{
      part(box(.86,.6,.86),MAT.wood,0,.3,0,g);part(box(.9,.07,.9),MAT.dark,0,.62,0,g);
      part(box(.88,.06,.06),MAT.dark,0,.3,.41,g,false);part(box(.88,.06,.06),MAT.dark,0,.3,-.41,g,false);
      addArrow(g,.2);break;}
    case 'sorter':{
      part(box(.9,.18,.9),MAT.blue,0,.09,0,g);part(box(.6,.06,.6),MAT.dark,0,.2,0,g);
      for(let i=0;i<4;i++){if(i===2)continue;const ag=new THREE.Group();ag.rotation.y=-i*Math.PI/2;g.add(ag);const a=addArrow(ag,.22);a.position.x=.36;a.scale.setScalar(i===0?1.15:.7);}
      const fm=new THREE.MeshBasicMaterial({color:0x555555});part(cyl(.13,.13,.14,12),fm,0,.3,0,g,false);g.userData.flt=fm;
      break;}
    case 'hub':{
      part(box(2.9,.3,2.9),MAT.concrete,0,.15,0,g);part(box(2.2,1.2,2.2),MAT.navy,0,.9,0,g);
      part(box(2.4,.12,2.4),MAT.orange,0,1.56,0,g);
      for(let i=0;i<4;i++){const wg=new THREE.Group();wg.rotation.y=i*Math.PI/2;g.add(wg);part(box(1.6,.18,.02),MAT.win,0,.95,1.105,wg,false);part(box(.5,.25,.3),MAT.dark,0,.42,1.3,wg);}
      part(cyl(.1,.16,1.4,10),MAT.gray,0,2.3,0,g);
      const ring=new THREE.Mesh(G('ring',()=>new THREE.TorusGeometry(.45,.05,8,28)),MAT.ring);ring.position.y=2.75;ring.rotation.x=Math.PI/2;g.add(ring);g.userData.ring=ring;
      const ring2=new THREE.Mesh(G('ring2',()=>new THREE.TorusGeometry(.3,.04,8,24)),MAT.ring);ring2.position.y=2.45;ring2.rotation.x=Math.PI/2;g.add(ring2);g.userData.ring2=ring2;
      break;}
  }
  if(lvl>1){for(let i=0;i<lvl-1;i++)part(box(.07,.05,.07),MAT.gold,-.38+i*.1,0.33,-.47,g,false);}
  return g;
}

// ---------- world (ground, ore, trees)
let groundMat=new THREE.MeshStandardMaterial({roughness:1}),groundMesh,borderLine,oreMesh,worldBuilt=false,curArea=-1;
function tileW(x,y){return [x-CX+.5,y-CY+.5];}
function drawGround(){
  const P=16,c=document.createElement('canvas');c.width=W*P;c.height=H*P;const g=c.getContext('2d');const rnd=mulberry32(S.seed+7);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const inA=inArea(x,y),n=rnd(),o=ORE[x+y*W];
    g.fillStyle=o?ORE_COL[o]:(inA?`hsl(${96+n*12},${30+n*8}%,${27+n*4}%)`:`hsl(${92+n*10},20%,${17+n*3}%)`);
    g.fillRect(x*P,y*P,P,P);
    if(o){g.fillStyle='rgba(255,255,255,.08)';g.fillRect(x*P+3,y*P+3,4,4);g.fillRect(x*P+9,y*P+8,3,3);}
    if(o&&!inA){g.fillStyle='rgba(0,0,0,.38)';g.fillRect(x*P,y*P,P,P);}
    if(inA){g.strokeStyle='rgba(0,0,0,.13)';g.lineWidth=1;g.strokeRect(x*P+.5,y*P+.5,P-1,P-1);}
  }
  const tex=new THREE.CanvasTexture(c);tex.encoding=THREE.sRGBEncoding;tex.anisotropy=renderer.capabilities.getMaxAnisotropy();
  if(groundMat.map)groundMat.map.dispose();groundMat.map=tex;groundMat.needsUpdate=true;
  const a=areaR();
  if(borderLine)scene.remove(borderLine);
  const pts=[[-a,-a],[a,-a],[a,a],[-a,a],[-a,-a]].map(p=>new THREE.Vector3(p[0],.03,p[1]));
  borderLine=new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0xffd24a}));scene.add(borderLine);
  curArea=a;
}
let worldObjs=[],worldSeed=null;
function buildWorld(){
  worldSeed=S.seed;
  for(const o of worldObjs)scene.remove(o);worldObjs=[];
  if(!groundMesh){
    groundMesh=new THREE.Mesh(new THREE.PlaneGeometry(W,H),groundMat);groundMesh.rotation.x=-Math.PI/2;groundMesh.receiveShadow=true;scene.add(groundMesh);
    const outer=new THREE.Mesh(new THREE.PlaneGeometry(400,400),M(0x3c5a2a,{roughness:1}));outer.rotation.x=-Math.PI/2;outer.position.y=-.02;outer.receiveShadow=true;scene.add(outer);
  }
  drawGround();
  const rnd=mulberry32(S.seed+3);let n=0;for(let i=0;i<W*H;i++)if(ORE[i])n++;
  oreMesh=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.13,0),new THREE.MeshStandardMaterial({roughness:.8,metalness:.15}),Math.max(1,n*2));
  const d=new THREE.Object3D(),col=new THREE.Color();let k=0;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const o=ORE[x+y*W];if(!o)continue;for(let j=0;j<2;j++){
    const [wx,wz]=tileW(x,y);d.position.set(wx+(rnd()-.5)*.6,.05,wz+(rnd()-.5)*.6);d.rotation.set(rnd()*3,rnd()*3,rnd()*3);d.scale.setScalar(.7+rnd()*.8);d.updateMatrix();
    oreMesh.setMatrixAt(k,d.matrix);col.setHex(ITEMS[ORE_ITEM[o]].c);if(o===3)col.setHex(0x1a1a1a);oreMesh.setColorAt(k,col);k++;}}
  oreMesh.count=k;oreMesh.castShadow=true;oreMesh.receiveShadow=true;scene.add(oreMesh);worldObjs.push(oreMesh);
  const tr=mulberry32(S.seed+11),NT=520;
  const trunk=new THREE.InstancedMesh(new THREE.CylinderGeometry(.12,.16,.8,6),M(0x6b4a2b),NT);
  const crown=new THREE.InstancedMesh(new THREE.ConeGeometry(.75,1.8,7),M(0x2f6b33),NT);
  for(let i=0;i<NT;i++){let x,z;do{x=(tr()-.5)*110;z=(tr()-.5)*110;}while(Math.abs(x)<33.5&&Math.abs(z)<33.5);
    const s=.7+tr()*.9;d.rotation.set(0,tr()*6,0);d.scale.set(s,s,s);d.position.set(x,.4*s,z);d.updateMatrix();trunk.setMatrixAt(i,d.matrix);
    d.position.set(x,(.8+.9)*s,z);d.updateMatrix();crown.setMatrixAt(i,d.matrix);col.setHSL(.27+tr()*.08,.45,.22+tr()*.1);crown.setColorAt(i,col);}
  trunk.castShadow=crown.castShadow=true;scene.add(trunk);scene.add(crown);worldObjs.push(trunk,crown);
}

// ---------- items
const MAXI=3000,IMESH={},dummy=new THREE.Object3D();
(function(){
  const shapes={ore:()=>new THREE.DodecahedronGeometry(.13,0),plate:()=>new THREE.BoxGeometry(.3,.06,.3),brick:()=>new THREE.BoxGeometry(.3,.14,.17),
    gear:()=>new THREE.CylinderGeometry(.16,.16,.07,8),wire:()=>{const t=new THREE.TorusGeometry(.1,.04,6,12);t.rotateX(Math.PI/2);return t;},
    chip:()=>new THREE.BoxGeometry(.26,.05,.26),bar:()=>new THREE.BoxGeometry(.34,.1,.13),engine:()=>new THREE.BoxGeometry(.26,.22,.26),robot:()=>new THREE.BoxGeometry(.22,.34,.2),
    pipe:()=>{const c=new THREE.CylinderGeometry(.07,.07,.36,10);c.rotateZ(Math.PI/2);return c;},frame:()=>new THREE.BoxGeometry(.36,.12,.36),
    battery:()=>new THREE.CylinderGeometry(.1,.1,.24,12),solar:()=>new THREE.BoxGeometry(.38,.04,.3),sat:()=>new THREE.OctahedronGeometry(.2,0)};
  const hh={ore:.12,plate:.03,brick:.07,gear:.035,wire:.04,chip:.025,bar:.05,engine:.11,robot:.17,pipe:.07,frame:.06,battery:.12,solar:.02,sat:.2};
  for(const k of IKEYS){const it=ITEMS[k];const m=new THREE.InstancedMesh(shapes[it.sh](),new THREE.MeshStandardMaterial({color:it.c,roughness:.5,metalness:it.sh==='ore'?.1:.4,emissive:k==='robot'?0x332200:k==='satellite'?0x334455:0}),MAXI);
    m.count=0;m.frustumCulled=false;m.castShadow=true;scene.add(m);IMESH[k]=m;it.y=.065+hh[it.sh];}
})();
function addItem(it,x,z,r){const m=IMESH[it];if(m.count>=MAXI)return;dummy.position.set(x,ITEMS[it].y,z);dummy.rotation.set(0,-r*Math.PI/2,0);dummy.scale.setScalar(1);dummy.updateMatrix();m.setMatrixAt(m.count++,dummy.matrix);}
function renderItems(){
  for(const k in IMESH)IMESH[k].count=0;
  const bs=beltSpd(),ex=Math.min(TICK,(performance.now()-lastTickAt)/1000);
  for(const b of S.b){
    if(b.item===null)continue;
    if(b.t==='belt'){const ip=b.ip<1?Math.min(1,b.ip+bs*ex):1;addItem(b.item,b.x-CX+.5+DX[b.r]*(ip-.5),b.y-CY+.5+DY[b.r]*(ip-.5),b.r);}
    else if(b.t==='splitter'||b.t==='sorter')addItem(b.item,b.x-CX+.5,b.y-CY+.5,0);
  }
  for(const k in IMESH)IMESH[k].instanceMatrix.needsUpdate=true;
}

// ---------- building meshes sync
const meshes=new Map();let syncedVer=-1;
function bkey(b){return b.t+b.x+','+b.y+','+b.r+','+b.lvl;}
function syncMeshes(){
  if(syncedVer===structVer)return;syncedVer=structVer;
  const seen=new Set();
  for(const b of S.b){
    seen.add(b.id);const k=bkey(b);let e=meshes.get(b.id);
    if(e&&e.key!==k){
      if(e.key.split(',').slice(0,2).join()===k.split(',').slice(0,2).join()&&e.key.split(',')[3]===k.split(',')[3]){e.g.rotation.y=-b.r*Math.PI/2;e.key=k;}
      else{scene.remove(e.g);e=null;}
    }
    if(!e){const g=mkBuilding(b.t,b.lvl);const [wx,wz]=tileW(b.x,b.y);g.position.set(wx,0,wz);g.rotation.y=-b.r*Math.PI/2;scene.add(g);e={g,key:k,pop:0};meshes.set(b.id,e);}
  }
  for(const [id,e] of meshes)if(!seen.has(id)){scene.remove(e.g);meshes.delete(id);}
}
const puffs=[];{const pg=new THREE.SphereGeometry(.13,6,5);for(let i=0;i<160;i++){const m=new THREE.Mesh(pg,new THREE.MeshBasicMaterial({color:0x8a8a8a,transparent:true,opacity:0,depthWrite:false}));m.visible=false;scene.add(m);puffs.push({m,life:0});}}
const tmpV=new THREE.Vector3();
function spawnPuff(o){const f=puffs.find(q=>q.life<=0);if(!f)return;o.getWorldPosition(tmpV);f.life=1.8;f.m.position.set(tmpV.x,tmpV.y+.3,tmpV.z);f.m.scale.setScalar(.6);f.m.visible=true;}
let hubPulse=0;
function animBuildings(dt,t){
  for(const [id,e] of meshes){
    const b=BY.get(id);if(!b)continue;const u=e.g.userData;const work=b.st==='work';
    if(e.pop<1){e.pop=Math.min(1,e.pop+dt*5);const s=e.pop<1?1+Math.sin(e.pop*Math.PI)*.25:1;e.g.scale.set(s,s*(.4+.6*e.pop),s);}
    if(u.spin.length&&(work||u.always))for(const [o,ax,sp] of u.spin)o.rotation[ax]+=dt*sp;
    if(u.light)u.light.material=LIGHT[b.st]||LIGHT[''];
    if(u.glow)u.glow.material=work?MAT.glowOn:MAT.glowOff;
    if(u.flt)u.flt.color.setHex(b.flt?ITEMS[b.flt].c:0x555555);
    if(work&&u.smoke.length)for(const c of u.smoke)if(Math.random()<dt*2.2)spawnPuff(c);
    if(u.ring){u.ring.rotation.z+=dt*(1+hubPulse*6);u.ring2.rotation.z-=dt*(1.5+hubPulse*6);const s=1+hubPulse*.25;u.ring.scale.set(s,s,s);}
  }
  hubPulse=Math.max(0,hubPulse-dt*2);
  for(const p of puffs){if(p.life<=0)continue;p.life-=dt;p.m.position.y+=dt*.7;p.m.position.x+=dt*.2;p.m.scale.multiplyScalar(1+dt*.5);p.m.material.opacity=.42*Math.max(0,p.life/1.8);if(p.life<=0)p.m.visible=false;}
  beltTex.offset.x-=beltSpd()*2*dt;
}

// ---------- drones (players)
const drones={};
function labelSprite(text,color){const c=document.createElement('canvas');c.width=256;c.height=64;const g=c.getContext('2d');g.font='bold 30px system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';
  const w=Math.min(250,g.measureText(text).width+28);g.fillStyle='rgba(10,14,20,.75)';g.beginPath();if(g.roundRect)g.roundRect(128-w/2,8,w,48,14);else g.rect(128-w/2,8,w,48);g.fill();
  g.fillStyle='#'+color.toString(16).padStart(6,'0');g.fillText(text,128,33);const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthTest:false,transparent:true}));s.scale.set(2,.5,1);s.renderOrder=10;return s;}
function mkDrone(p){
  const g=new THREE.Group();const cm=M(p.color,{metalness:.3,roughness:.4});
  part(G('dbody',()=>new THREE.SphereGeometry(.22,14,10)),cm,0,0,0,g);
  part(box(.9,.04,.06),MAT.dark,0,.05,0,g).rotation.y=Math.PI/4;part(box(.9,.04,.06),MAT.dark,0,.05,0,g).rotation.y=-Math.PI/4;
  const rot=[];for(let i=0;i<4;i++){const a=Math.PI/4+i*Math.PI/2;const r=part(box(.36,.01,.05),MAT.white,Math.cos(a)*.32,.09,Math.sin(a)*.32,g,false);rot.push(r);}
  part(G('deye',()=>new THREE.SphereGeometry(.07,8,6)),MAT.screen,0,-.02,.19,g,false);
  const lbl=labelSprite(p.name,p.color);lbl.position.y=.75;g.add(lbl);
  const hl=new THREE.Mesh(G('hl',()=>{const pl=new THREE.PlaneGeometry(1,1);pl.rotateX(-Math.PI/2);return pl;}),new THREE.MeshBasicMaterial({color:p.color,transparent:true,opacity:.35,depthWrite:false}));hl.position.y=.03;scene.add(hl);
  const beam=new THREE.Mesh(G('beam',()=>new THREE.CylinderGeometry(.015,.015,1,6)),new THREE.MeshBasicMaterial({color:p.color,transparent:true,opacity:.35}));scene.add(beam);
  scene.add(g);return {g,rot,hl,beam,name:p.name,x:p.x||0,z:p.z||0};
}
function updateDrones(dt,t){
  for(const pid in players){
    const p=players[pid];let d=drones[pid];
    if(!d||d.name!==p.name){if(d){scene.remove(d.g);scene.remove(d.hl);scene.remove(d.beam);}d=drones[pid]=mkDrone(p);}
    const k=Math.min(1,dt*(pid===myPid?14:6));d.x+=(p.x-d.x)*k;d.z+=(p.z-d.z)*k;
    const y=2+Math.sin(t*2+pid.length)*.12;d.g.position.set(d.x,y,d.z);d.g.rotation.y+=dt*.5;
    for(const r of d.rot)r.rotation.y+=dt*30;
    d.beam.position.set(d.x,y/2,d.z);d.beam.scale.y=y;
    const show=pid!==myPid&&p.tx>=0;d.hl.visible=show;if(show){const [wx,wz]=tileW(p.tx,p.ty);d.hl.position.x=wx;d.hl.position.z=wz;}
  }
  for(const pid in drones)if(!players[pid]){const d=drones[pid];scene.remove(d.g);scene.remove(d.hl);scene.remove(d.beam);delete drones[pid];}
}

// ---------- ghost / cursor
const hlMesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.22,depthWrite:false}));hlMesh.position.y=.025;hlMesh.visible=false;scene.add(hlMesh);
const ghostOk=new THREE.MeshBasicMaterial({color:0x5cff7a,transparent:true,opacity:.45,depthWrite:false});
const ghostBad=new THREE.MeshBasicMaterial({color:0xff4a3a,transparent:true,opacity:.45,depthWrite:false});
let ghost=null,ghostType=null;
function setGhost(t){
  if(ghost){scene.remove(ghost);ghost=null;}ghostType=t;if(!t||t==='rm')return;
  ghost=mkBuilding(t,1);ghost.traverse(o=>{if(o.isMesh){o.material=ghostOk;o.castShadow=false;}});scene.add(ghost);
}

// ============================================================ CAMERA & INPUT
const cam={tx:.5,tz:.5,dist:22,tdist:22,yaw:.6,tyaw:.6,pitch:.92,tpitch:.92};
const keys={};
let tool=null,rot=0,hover=null,selected=null,buildRec='gear',buildFlt=null;
let drag=null;
function updateCamera(dt){
  const sp=cam.dist*1.1*dt;const fx=-Math.sin(cam.yaw),fz=-Math.cos(cam.yaw),rx=Math.cos(cam.yaw),rz=-Math.sin(cam.yaw);
  if(running&&!chatOpen()){
    if(keys.KeyW||keys.ArrowUp){cam.tx+=fx*sp;cam.tz+=fz*sp;}
    if(keys.KeyS||keys.ArrowDown){cam.tx-=fx*sp;cam.tz-=fz*sp;}
    if(keys.KeyD||keys.ArrowRight){cam.tx+=rx*sp;cam.tz+=rz*sp;}
    if(keys.KeyA||keys.ArrowLeft){cam.tx-=rx*sp;cam.tz-=rz*sp;}
    if(keys.KeyQ)cam.tyaw+=dt*1.8;if(keys.KeyE)cam.tyaw-=dt*1.8;
  }
  if(!running)cam.tyaw+=dt*.08;
  cam.tx=Math.max(-38,Math.min(38,cam.tx));cam.tz=Math.max(-38,Math.min(38,cam.tz));
  const k=Math.min(1,dt*10);cam.yaw+=(cam.tyaw-cam.yaw)*k;cam.dist+=(cam.tdist-cam.dist)*k;cam.pitch+=(cam.tpitch-cam.pitch)*k;
  const cp=Math.cos(cam.pitch);
  camera.position.set(cam.tx+Math.sin(cam.yaw)*cp*cam.dist,Math.sin(cam.pitch)*cam.dist,cam.tz+Math.cos(cam.yaw)*cp*cam.dist);
  camera.lookAt(cam.tx,0,cam.tz);
  sun.position.set(cam.tx+18,40,cam.tz+12);sun.target.position.set(cam.tx,0,cam.tz);
}
const ray=new THREE.Raycaster(),mvec=new THREE.Vector2();
let mouseX=0,mouseY=0;
function pick(cx,cy){
  mvec.x=(cx/innerWidth)*2-1;mvec.y=-(cy/innerHeight)*2+1;ray.setFromCamera(mvec,camera);
  const o=ray.ray.origin,d=ray.ray.direction;if(d.y>-1e-4)return null;const t=-o.y/d.y;
  const wx=o.x+d.x*t,wz=o.z+d.z*t;return {wx,wz,x:Math.floor(wx+CX),y:Math.floor(wz+CY)};
}
function canPlace(t,x,y){
  const def=BUILD[t];if(def.req&&!sk(def.req))return 'Noch nicht erforscht';
  if(!inArea(x,y))return 'Außerhalb des Baugebiets';
  const ex=bAt(x,y);if(ex)return ex.t===t?null:'Platz belegt';
  if((t==='miner'||t==='bigminer')&&!ORE[x+y*W])return 'Nur auf Erz';
  if(S.money<costOf(t))return 'Zu teuer';return null;
}
function selectTool(t){
  if(t&&t!=='rm'){const def=BUILD[t];if(def.req&&!sk(def.req)){toast(`🔒 ${def.n}: erst im Skill-Baum erforschen`,'err');sfx('err');return;}}
  tool=(tool===t)?null:t;setGhost(tool);if(tool)closeInfo();renderHotbar();renderToolopts();sfx('click');
}
function placeAt(x,y,r){
  const e=canPlace(tool,x,y);
  if(e==='Platz belegt')return false;
  if(e){if(!drag||!drag.warned){toast(e,'err');sfx('err');if(drag)drag.warned=true;}return false;}
  act({k:'build',t:tool,x,y,r,rec:buildRec,f:buildFlt});sfx('place');return true;
}
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{
  if(!running)return;try{canvas.setPointerCapture(e.pointerId);}catch(_){}
  const h=pick(e.clientX,e.clientY);
  drag={btn:e.button,sx:e.clientX,sy:e.clientY,lx:e.clientX,ly:e.clientY,moved:false,last:h?{x:h.x,y:h.y}:null,placed:new Set(),warned:false};
  if(e.button===0&&h){
    const b=bAt(h.x,h.y);
    if(tool==='rm'){act({k:'rm',x:h.x,y:h.y});sfx('rm');}
    else if(b&&!(tool==='belt'&&b.t==='belt')){selected=b.id;renderInfo(true);sfx('click');}
    else if(tool){if(placeAt(h.x,h.y,rot))drag.placed.add(h.x+','+h.y);}
    else closeInfo();
  }
});
canvas.addEventListener('pointermove',e=>{
  mouseX=e.clientX;mouseY=e.clientY;
  if(!running)return;
  const h=pick(e.clientX,e.clientY);hover=h;
  if(drag){
    const dx=e.clientX-drag.lx,dy=e.clientY-drag.ly;drag.lx=e.clientX;drag.ly=e.clientY;
    if(Math.abs(e.clientX-drag.sx)+Math.abs(e.clientY-drag.sy)>6)drag.moved=true;
    if(drag.btn===2&&drag.moved){cam.tyaw-=dx*.007;cam.tpitch=Math.max(.45,Math.min(1.45,cam.tpitch+dy*.005));}
    else if(drag.btn===1){const k=cam.dist*.0016;const rx=Math.cos(cam.yaw),rz=-Math.sin(cam.yaw),fx=-Math.sin(cam.yaw),fz=-Math.cos(cam.yaw);cam.tx-=rx*dx*k-fx*dy*k;cam.tz-=rz*dx*k-fz*dy*k;}
    else if(drag.btn===0&&h&&drag.last&&(h.x!==drag.last.x||h.y!==drag.last.y)){
      if(tool==='belt'){
        if(!drag.start)drag.start={x:drag.last.x,y:drag.last.y};
        if(!drag.axis)drag.axis=Math.abs(h.x-drag.start.x)>=Math.abs(h.y-drag.start.y)?'x':'y';
        const tx=drag.axis==='x'?h.x:drag.start.x,ty=drag.axis==='y'?h.y:drag.start.y;
        let {x,y}=drag.last;let guard=0;
        while((x!==tx||y!==ty)&&guard++<80){
          let d;if(x!==tx)d=tx>x?0:2;else d=ty>y?1:3;
          if(drag.placed.has(x+','+y))act({k:'build',t:'belt',x,y,r:d});
          x+=DX[d];y+=DY[d];rot=d;
          if(placeAt(x,y,d))drag.placed.add(x+','+y);
        }
        drag.last={x,y};
      }else{if(tool==='rm')act({k:'rm',x:h.x,y:h.y});drag.last={x:h.x,y:h.y};}
    }
  }
});
canvas.addEventListener('pointerup',e=>{
  if(drag&&drag.btn===2&&!drag.moved&&running){const h=pick(e.clientX,e.clientY);if(h){const b=bAt(h.x,h.y);
    if(tool&&tool!=='rm'&&(!b||b.t==='hub')){tool=null;setGhost(null);renderHotbar();}
    else if(b&&b.t!=='hub'){act({k:'rm',x:h.x,y:h.y});sfx('rm');if(selected===b.id)closeInfo();}
    else if(tool){tool=null;setGhost(null);renderHotbar();}}}
  drag=null;
});
canvas.addEventListener('wheel',e=>{e.preventDefault();cam.tdist=Math.max(7,Math.min(60,cam.tdist*(e.deltaY>0?1.12:.89)));},{passive:false});
function chatOpen(){return !$('chatIn').hidden;}
addEventListener('keydown',e=>{
  if(!running)return;
  if(chatOpen()){
    if(e.key==='Enter'){const m=$('chatIn').value.trim();$('chatIn').value='';$('chatIn').hidden=true;$('chatIn').blur();if(m){if(isHost)chatAll('host',m);else if(hostConn)hostConn.send({t:'chat',m});}}
    else if(e.key==='Escape'){$('chatIn').hidden=true;$('chatIn').blur();}
    return;
  }
  if(e.target&&e.target.tagName==='INPUT')return;
  keys[e.code]=true;
  if(e.key==='Enter'){$('chatIn').hidden=false;setTimeout(()=>$('chatIn').focus(),0);e.preventDefault();return;}
  if(e.code==='KeyB'){toggleBook();return;}
  if(e.code==='Escape'){if(!$('book').hidden)toggleBook(false);else if(!$('tree').hidden)toggleTree(false);else if(!$('help').hidden)$('help').hidden=true;else if(tool){tool=null;setGhost(null);renderHotbar();}else closeInfo();return;}
  if(e.code==='KeyT'){toggleTree();return;}
  if(e.code==='KeyH'){$('help').hidden=!$('help').hidden;return;}
  if(!$('tree').hidden||!$('book').hidden)return;
  const n=parseInt(e.key);if(!isNaN(n)&&e.key.length===1){const i=n===0?9:n-1;if(i<HOTBAR.length)selectTool(HOTBAR[i]);return;}
  if(e.code==='KeyX'){selectTool('rm');return;}
  if(e.code==='KeyR'){
    if(tool&&tool!=='rm'){rot=(rot+(e.shiftKey?3:1))%4;sfx('click');}
    else if(hover){const b=bAt(hover.x,hover.y);if(b&&b.t!=='hub'){act({k:'rot',id:b.id});sfx('click');}}
    return;}
  if(e.code==='KeyF'&&hover){const b=bAt(hover.x,hover.y);if(b&&b.t!=='hub'){if(b.t==='assembler'&&b.rec)buildRec=b.rec;if(b.t==='sorter')buildFlt=b.flt;tool=null;selectTool(b.t);rot=b.r;}return;}
});
addEventListener('keyup',e=>{keys[e.code]=false;});
addEventListener('blur',()=>{for(const k in keys)keys[k]=false;});

// ============================================================ UI
function toast(m,k){const d=document.createElement('div');d.className='toast panel '+(k||'');d.textContent=m;$('toasts').appendChild(d);
  while($('toasts').children.length>5)$('toasts').firstChild.remove();
  setTimeout(()=>{d.style.opacity=0;setTimeout(()=>d.remove(),400);},3200);}
function showChat(d){const el=document.createElement('div');el.innerHTML=`<b style="color:#${(d.c||0xffffff).toString(16).padStart(6,'0')}">${esc(d.n)}:</b> ${esc(d.m)}`;$('chatlog').appendChild(el);
  while($('chatlog').children.length>8)$('chatlog').firstChild.remove();sfx('chat');setTimeout(()=>{el.style.opacity=0;setTimeout(()=>el.remove(),1000);},12000);}
function renderHotbar(){
  const hb=$('hotbar');
  if(!hb.children.length){
    HOTBAR.forEach((t,i)=>{const d=document.createElement('div');d.className='slot';d.dataset.t=t;d.title=BUILD[t].n+' – '+BUILD[t].d;
      d.innerHTML=`<span class="k">${i<9?i+1:i===9?0:''}</span><span class="ic">${BUILD[t].ic}</span><span>${BUILD[t].n.replace('Verkaufsterminal','Terminal')}</span><span class="pr"></span>`;d.onclick=()=>selectTool(t);hb.appendChild(d);});
    const d=document.createElement('div');d.className='slot';d.dataset.t='rm';d.title='Abrissmodus – volle Erstattung';d.innerHTML='<span class="k">X</span><span class="ic">🗑️</span><span>Abriss</span><span class="pr"></span>';d.onclick=()=>selectTool('rm');hb.appendChild(d);
  }
  for(const d of hb.children){const t=d.dataset.t;d.classList.toggle('on',tool===t);if(t==='rm')continue;
    const def=BUILD[t],lock=def.req&&!sk(def.req),c=costOf(t);d.classList.toggle('lock',!!lock);d.classList.toggle('poor',!lock&&S.money<c);
    d.querySelector('.pr').textContent=lock?'🔒':money(c);}
}
let lastTO='';
function renderToolopts(){
  let h='';
  if(tool==='assembler'){h='<span style="opacity:.75;align-self:center">Rezept für neue Montierer:</span>'+RKEYS.filter(k=>RECIPES[k].m==='assembler').map(k=>{const ok=recUnlocked(RECIPES[k]);return `<button data-r="${k}" class="${buildRec===k?'on':''}" ${ok?'':'disabled'}>${ok?'':'🔒 '}${ITEMS[Object.keys(RECIPES[k].out)[0]].n}</button>`;}).join('');}
  else if(tool==='sorter'){h='<span style="opacity:.75;align-self:center">Filter für neue Sortierer:</span><button data-f="" class="'+(!buildFlt?'on':'')+'">keiner</button>'+IKEYS.map(k=>`<button data-f="${k}" class="${buildFlt===k?'on':''}">${ITEMS[k].n}</button>`).join('');}
  const el=$('toolopts');if(!h){el.hidden=true;lastTO='';return;}
  if(h!==lastTO){el.innerHTML=h;lastTO=h;}el.hidden=false;
}
$('toolopts').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.r!==undefined)buildRec=b.dataset.r;if(b.dataset.f!==undefined)buildFlt=b.dataset.f||null;renderToolopts();sfx('click');});
function renderRoom(){
  let h='';
  if(isHost){
    if(netStatus==='online')h+=`<div>Raum-Code <small style="opacity:.6">(an Kollegen schicken)</small></div><div style="display:flex;align-items:center;gap:8px"><span class="code">${roomCode}</span><button id="btnCopy" style="padding:3px 8px;font-size:12px">kopieren</button></div>`;
    else if(netStatus==='connecting')h+='<div>🔌 Verbinde mit Koop-Server …</div>';
    else h+='<div>⚠️ Offline – Koop nicht verfügbar<br><small style="opacity:.7">(Internet nötig)</small></div>';
  }else h+=`<div>Verbunden mit Raum <b style="color:#f2b61c">${esc(roomCode)}</b></div>`;
  h+='<div style="margin-top:6px;opacity:.7;font-size:12px">Spieler</div>';
  for(const pid in players){const p=players[pid];h+=`<div class="pl"><span class="dot" style="background:#${p.color.toString(16).padStart(6,'0')}"></span>${esc(p.name)}${pid===myPid?' <small style="opacity:.6">(du)</small>':''}${pid==='host'?' 👑':''}</div>`;}
  $('room').innerHTML=h;
  const bc=$('btnCopy');if(bc)bc.onclick=()=>{navigator.clipboard&&navigator.clipboard.writeText(roomCode);toast('Code kopiert: '+roomCode,'good');};
}
let lastQuestHtml='';
function renderQuests(){
  let h='<h3>🎯 Ziele</h3>';
  const qd=S.qd||{};const open=QUESTS.map((q,i)=>i).filter(i=>!qd[i]).slice(0,3);
  if(!open.length)h+='<div class="q">🏆 Alle Ziele erreicht! Freies Spiel – baut die größte Fabrik.</div>';
  open.forEach((i,j)=>{const q=QUESTS[i];const [c,g]=q.p();const pc=Math.min(100,c/g*100);
    h+=`<div class="q ${j>0?'next':''}"><span class="rw">+${money(q.rw)}</span>${esc(q.d)}<div style="opacity:.7;font-size:11px">${fmt(Math.min(c,g))} / ${fmt(g)}</div><div class="bar"><i style="width:${pc}%"></i></div></div>`;});
  h+=`<div style="opacity:.5;font-size:11px">${Object.keys(qd).length} / ${QUESTS.length} erreicht</div>`;
  if(h!==lastQuestHtml){$('quests').innerHTML=h;lastQuestHtml=h;}
}
const STXT={work:'⚙️ Arbeitet',input:'⏳ Wartet auf Material',blocked:'⛔ Ausgang blockiert',noore:'❌ Kein Erz','':'—'};
function invTxt(inv){const a=[];for(const k in inv)if(inv[k])a.push(`${inv[k]}× ${ITEMS[k].n}`);return a.join(', ')||'leer';}
function recTxt(r){const i=Object.entries(r.in).map(([k,v])=>`${v} ${ITEMS[k].n}`).join(' + ');const o=Object.entries(r.out).map(([k,v])=>`${v} ${ITEMS[k].n}`).join(', ');return `${i} → ${o}`;}
let lastInfo='';
function closeInfo(){selected=null;$('info').hidden=true;lastInfo='';}
function renderInfo(force){
  if(selected==null)return;const b=BY.get(selected);if(!b){closeInfo();return;}
  const def=BUILD[b.t];let h=`<h3>${def.ic} ${def.n}${def.up?` <small style="opacity:.7">Stufe ${b.lvl}</small>`:''}</h3><div style="opacity:.75">${def.d}</div>`;
  if(b.t==='miner'||b.t==='bigminer'){const o=ORE[b.x+b.y*W];h+=`<div class="st">${STXT[b.st]||''}</div><div>Erz: <b>${ORE_NAME[o]||'–'}</b> · ${(minerRate(b)).toFixed(2)}/s</div><div class="inv">Ausgang: ${b.out.length}/${outCap()}</div>`;}
  else if(b.t==='smelter'||b.t==='foundry'||b.t==='assembler'){
    h+=`<div class="st">${STXT[b.st]||''} · Tempo ×${machineSpeed(b).toFixed(2)}</div>`;
    const r=b.rec&&RECIPES[b.rec];if(r)h+=`<div>${recTxt(r)} <small style="opacity:.6">(${(r.t/machineSpeed(b)).toFixed(1)}s)</small></div>`;
    h+=`<div class="pbar"><i style="width:${Math.round((b.busy?b.prog:0)*100)}%"></i></div><div class="inv">Lager: ${invTxt(b.inv)} · Ausgang: ${b.out.length}/${outCap()}</div>`;
    if(b.t==='assembler'){h+='<div style="margin-top:8px;opacity:.8">Rezept wählen:</div><div class="rec">';
      for(const k of RKEYS){const rr=RECIPES[k];if(rr.m!=='assembler')continue;const ok=recUnlocked(rr);const o=Object.keys(rr.out)[0];
        h+=`<button data-act="rec:${k}" class="${b.rec===k?'on':''}" ${ok?'':'disabled'} title="${esc(recTxt(rr))}">${ok?'':'🔒 '}${ITEMS[o].n}</button>`;}
      h+='</div>';}
    if(b.t!=='assembler'){h+='<div class="inv" style="margin-top:4px">Rezepte: '+RKEYS.filter(k=>RECIPES[k].m===b.t).map(k=>recTxt(RECIPES[k])).join(' · ')+'</div>';}
  }
  else if(b.t==='chest'){h+=`<div class="st">Inhalt: ${b.out.length}/${chestCap()}</div><div class="inv">${invTxt(countArr(b.out))}</div>`;}
  else if(b.t==='sorter'){h+=`<div class="st">Filter: <b>${b.flt?ITEMS[b.flt].n:'keiner (verteilt alles)'}</b></div><div style="opacity:.75;font-size:12px">Filter-Item → geradeaus (großer Pfeil), alles andere → links/rechts.</div><div class="rec"><button data-act="flt:" class="${!b.flt?'on':''}">keiner</button>${IKEYS.map(k=>`<button data-act="flt:${k}" class="${b.flt===k?'on':''}">${ITEMS[k].n}</button>`).join('')}</div>`;}
  else if(b.t==='belt'){h+=`<div class="st">Tempo: ${beltSpd().toFixed(2)} Felder/s</div><div class="inv">Item: ${b.item?ITEMS[b.item].n:'–'}</div>`;}
  else if(b.t==='hub'||b.t==='terminal'){h+=`<div class="st">Verkaufsbonus ×${sellM().toFixed(2)}</div>`;}
  else if(b.t==='lab'){h+=`<div class="st">Forschungsbonus ×${rpM().toFixed(2)}</div>`;}
  h+='<div class="btns">';
  if(def.up){if(b.lvl<maxLvl()){const c=upCost(b);h+=`<button class="upbtn" data-act="up" ${S.money<c?'disabled':''}>⬆ Stufe ${b.lvl+1} (+50%) – ${money(c)}</button>`;}else h+='<span style="opacity:.7">⭐ Max. Stufe</span>';}
  if(b.t!=='hub')h+=`<button data-act="rot">↻ Drehen</button><button class="rmbtn" data-act="rm">🗑 Abreißen (+${money(b.paid)})</button>`;
  h+='</div>';
  if(force||h!==lastInfo){$('info').innerHTML=h;lastInfo=h;$('info').hidden=false;}
}
$('info').addEventListener('click',e=>{const a=e.target.closest('[data-act]');if(!a||selected==null)return;const b=BY.get(selected);if(!b)return;const v=a.dataset.act;
  if(v==='up'){act({k:'up',id:b.id});sfx('up');}else if(v==='rot'){act({k:'rot',id:b.id});sfx('click');}else if(v==='rm'){act({k:'rm',x:b.x,y:b.y});sfx('rm');closeInfo();}
  else if(v.startsWith('rec:')){act({k:'rec',id:b.id,rec:v.slice(4)});sfx('click');}
  else if(v.startsWith('flt:')){act({k:'flt',id:b.id,f:v.slice(4)||null});sfx('click');}});
function renderTip(){
  const tip=$('tip');
  if(!hover||drag||!$('tree').hidden||!$('help').hidden){tip.hidden=true;return;}
  const b=bAt(hover.x,hover.y);let t='';
  if(b){const def=BUILD[b.t];t=`${def.ic} ${def.n}${def.up?' (Stufe '+b.lvl+')':''}`;
    if(b.st&&b.t!=='belt'&&b.t!=='splitter')t+='\n'+(STXT[b.st]||'');
    if(b.t==='assembler'&&b.rec)t+='\n→ '+ITEMS[Object.keys(RECIPES[b.rec].out)[0]].n;
    if(b.t==='sorter')t+='\nFilter: '+(b.flt?ITEMS[b.flt].n:'keiner');
    if(b.t==='chest')t+=`\n${b.out.length}/${chestCap()} Items`;
    if(b.item)t+='\n'+ITEMS[b.item].n;}
  else if(hover.x>=0&&hover.y>=0&&hover.x<W&&hover.y<H&&ORE[hover.x+hover.y*W])t=`⛰️ ${ORE_NAME[ORE[hover.x+hover.y*W]]}-Vorkommen`+(inArea(hover.x,hover.y)?'':'\n🔒 außerhalb des Baugebiets');
  if(tool&&tool!=='rm'){const e=canPlace(tool,hover.x,hover.y);t=(t?t+'\n':'')+`${BUILD[tool].ic} ${BUILD[tool].n} – ${money(costOf(tool))}`+(e&&e!=='Platz belegt'?'\n⚠️ '+e:'');}
  if(!t){tip.hidden=true;return;}
  tip.textContent=t;tip.hidden=false;tip.style.left=(mouseX+16)+'px';tip.style.top=(mouseY+16)+'px';
}
function renderHint(){
  let h='';
  if(tool==='belt')h='Gedrückt ziehen, um Bänder zu legen · R drehen · Rechtsklick abbrechen';
  else if(tool==='rm')h='Klicken/Ziehen zum Abreißen · Esc beenden';
  else if(tool)h='Klick zum Bauen · R drehen (weißer Pfeil = Ausgabe) · Esc/Rechtsklick abbrechen';
  else h='1–0 Gebäude wählen · Maschine anklicken für Rezept & Upgrades · B Rezepte · T Forschung · H Hilfe · Enter Chat';
  $('hint').textContent=h;
}
function toggleTree(v){const el=$('tree');el.hidden=v===undefined?!el.hidden:!v;if(!el.hidden){lastTree='';renderTree();sfx('click');}}
let lastTree='';
let treeMode='res';
function renderTree(){
  if($('tree').hidden)return;
  const pat=treeMode==='pat',list=pat?P_SKILLS:SKILLS,own=pat?(S.ps||{}):S.skills,cur=pat?(S.pat||0):S.rp,LUT=pat?PSK:SK,cs=pat?'🏛️ ':'🔬 ';
  const px=s=>30+s.x*150,py=s=>20+s.y*100;
  const TW=30+Math.max(...list.map(s=>s.x))*150+132+30,TH=20+Math.max(...list.map(s=>s.y))*100+82+20;
  $('treeArea').style.width=TW+'px';$('treeArea').style.height=TH+'px';
  let svg=`<svg width="${TW}" height="${TH}">`;
  for(const s of list)for(const q of s.req){const r=LUT[q];const on=own[s.id];
    svg+=`<path d="M${px(r)+66} ${py(r)+82} C ${px(r)+66} ${py(r)+100}, ${px(s)+66} ${py(s)-18}, ${px(s)+66} ${py(s)}" stroke="${on?'#46c35a':own[q]?'#f2b61c':'#3b4452'}" stroke-width="3" fill="none" opacity=".8"/>`;}
  svg+='</svg>';
  let h=svg;
  for(const s of list){const owned=!!own[s.id],reqOk=s.req.every(q=>own[q]);
    const cls=owned?'owned':reqOk?(cur>=s.c?'avail':'poor'):'locked';
    h+=`<div class="node ${cls}" data-id="${s.id}" style="left:${px(s)}px;top:${py(s)}px"><b>${esc(s.n)}</b>${esc(s.d)}<span class="c">${owned?'✔':cs+fmt(s.c)}</span></div>`;}
  if(h!==lastTree){$('treeArea').innerHTML=h;lastTree=h;}
  $('treeCur').innerHTML=pat?`🏛️ <b>${S.pat||0}</b> Patente`:`🔬 <b>${fmt(S.rp)}</b>`;
  $('tabRes').classList.toggle('on',!pat);$('tabPat').classList.toggle('on',pat);
  $('patInfo').hidden=!pat;
  if(pat){const g=patGain();
    $('patStats').textContent=`Verdient in dieser Runde: ${money(S.runEarn||0)} · Patente gesamt: ${S.patTot||0} (+${(S.patTot||0)*5}% Verkauf & Forschung) · Neugründungen: ${S.pre||0}`;
    const bt=$('btnPrest');bt.disabled=g<1;bt.textContent=`🏛️ Firma neu gründen: +${g} Patente`;
    $('patNext').textContent=`nächstes Patent bei ${money(Math.pow(g+1,2)*100000)} verdient`;}
}
$('treeArea').addEventListener('click',e=>{const n=e.target.closest('.node');if(!n)return;
  if(treeMode==='pat'){const s=PSK[n.dataset.id],ps=S.ps||{};if(ps[s.id])return;
    if(!s.req.every(q=>ps[q])){toast('Erst die Voraussetzungen kaufen','err');sfx('err');return;}
    if((S.pat||0)<s.c){toast('Nicht genug Patente – gründet die Firma neu','err');sfx('err');return;}
    act({k:'pbuy',id:s.id});return;}
  const s=SK[n.dataset.id];if(S.skills[s.id])return;
  if(!s.req.every(q=>S.skills[q])){toast('Erst die Voraussetzungen erforschen','err');sfx('err');return;}
  if(S.rp<s.c){toast('Nicht genug Forschungspunkte','err');sfx('err');return;}
  act({k:'res',id:s.id});});
$('tabRes').onclick=()=>{treeMode='res';lastTree='';renderTree();sfx('click');};
$('tabPat').onclick=()=>{treeMode='pat';lastTree='';renderTree();sfx('click');};
$('btnPrest').onclick=()=>{const g=patGain();if(g<1)return;
  if(confirm(`Firma wirklich neu gründen?\n\nGebäude, Geld, Forschung und Skills werden für alle Spieler zurückgesetzt, ihr startet auf einer neuen Karte.\nIhr erhaltet +${g} Patente (dauerhaft).`))act({k:'prest'});};
function chip(k,n){const c='#'+ITEMS[k].c.toString(16).padStart(6,'0');return `<span class="chip"><i style="background:${c}"></i>${n?n+'× ':''}${esc(ITEMS[k].n)}</span>`;}
function skillFor(r){return r.req?SKILLS.find(s=>s.id===r.req):null;}
function renderBook(){
  const groups=[['miner','⛏️ Bohrer (auf Erzfeld)'],['smelter','🔥 Schmelzofen (wählt Rezept automatisch)'],['foundry','🏭 Gießerei'],['assembler','⚙️ Montierer (Rezept per Klick auf die Maschine wählen)']];
  let h='<p style="opacity:.75;font-size:13px">Alle Produkte, ihre Zutaten und wofür sie gut sind. Werte gelten pro Stück im Hauptquartier (inkl. Handels-Bonus) bzw. im Labor (inkl. Wissenschafts-Bonus).</p>';
  for(const [m,title] of groups){
    h+=`<h3>${title}${m!=='miner'&&BUILD[m].req&&!sk(BUILD[m].req)?' 🔒':''}</h3>`;
    if(m==='miner'){for(const k of ['iron_ore','copper_ore','coal','stone'])h+=`<div class="rcp">${chip(k)}<span class="arr">Bohrer auf ${esc(ITEMS[k].n)}-Feld</span><span class="meta">💰 ${money(ITEMS[k].v*sellM())} · 🔬 ${fmt(ITEMS[k].rp*rpM())}</span></div>`;continue;}
    for(const key of RKEYS){const r=RECIPES[key];if(r.m!==m)continue;const ok=recUnlocked(r)&&(!BUILD[m].req||sk(BUILD[m].req));const o=Object.keys(r.out)[0];
      const ins=Object.entries(r.in).map(([k,n])=>chip(k,n)).join(' + ');
      const sf=skillFor(r)||(BUILD[m].req?SK[BUILD[m].req]:null);
      const used=RKEYS.filter(k2=>RECIPES[k2].in[o]).map(k2=>ITEMS[Object.keys(RECIPES[k2].out)[0]].n);
      h+=`<div class="rcp ${ok?'':'lock'}">${ins}<span class="arr">→</span>${chip(o,r.out[o])}<span class="meta">⏱ ${r.t}s · 💰 ${money(ITEMS[o].v*sellM())} · 🔬 ${fmt(ITEMS[o].rp*rpM())}</span>`
        +(used.length?`<span style="width:100%;font-size:11px;opacity:.6">wird gebraucht für: ${used.map(esc).join(', ')}</span>`:'')
        +(!ok&&sf?`<span class="lk">🔒 Freischalten im Skill-Baum: „${esc(sf.n)}" (${fmt(sf.c)} 🔬)</span>`:'')+'</div>';}
  }
  $('bookBody').innerHTML=h;
}
function toggleBook(v){const el=$('book');el.hidden=v===undefined?!el.hidden:!v;if(!el.hidden){renderBook();sfx('click');}}
$('btnBook').onclick=()=>toggleBook();$('btnBookClose').onclick=()=>toggleBook(false);
$('btnTree').onclick=()=>toggleTree();$('btnTreeClose').onclick=()=>toggleTree(false);
$('btnHelp').onclick=()=>$('help').hidden=false;$('btnHelpClose').onclick=()=>$('help').hidden=true;
$('btnWin').onclick=()=>$('win').hidden=true;
function showWin(){$('winTxt').innerHTML=`Ihr habt 3 Satelliten ins All geschickt und eine echte Industrie aufgebaut!<br>Spielzeit: <b>${fmtTime(S.time)}</b><br><br>Das Spiel geht weiter – wie groß wird eure Fabrik?`;$('win').hidden=false;sfx('quest');}

// ---------- sound
let actx=null;
function tone(f,d,type,v,delay=0){try{actx=actx||new (window.AudioContext||window.webkitAudioContext)();const t=actx.currentTime+delay;const o=actx.createOscillator(),g=actx.createGain();o.type=type;o.frequency.setValueAtTime(f,t);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g).connect(actx.destination);o.start(t);o.stop(t+d+.02);}catch(e){}}
let lastSfx=0;
function sfx(k){const now=performance.now();if(k==='place'&&now-lastSfx<40)return;lastSfx=now;
  if(k==='place')tone(520,.07,'square',.025);else if(k==='rm')tone(180,.1,'sawtooth',.03);else if(k==='click')tone(800,.03,'sine',.03);
  else if(k==='err')tone(140,.15,'square',.03);else if(k==='up'){tone(500,.08,'triangle',.05);tone(750,.12,'triangle',.05,.07);}
  else if(k==='res'||k==='quest'||k==='join'){[523,659,784,1046].forEach((f,i)=>tone(f,.18,'triangle',.05,i*.08));}
  else if(k==='chat')tone(990,.06,'sine',.03);}

// ============================================================ LOOPS
let earnAcc=0,rpAcc=0,histM=[],histR=[],secTimer=0,saveTimer=0,questTimer=0,uiTimer=0;
function hostPeriodic(dt){
  secTimer+=dt;
  if(secTimer>=1){secTimer-=1;
    if(sk('interest')){const z=Math.min(S.money*.0005,Math.max(1,S.rt.m));S.money+=z;earnAcc+=z;S.runEarn=(S.runEarn||0)+z;}
    tickMarket();histM.push(earnAcc);histR.push(rpAcc);earnAcc=0;rpAcc=0;if(histM.length>10){histM.shift();histR.shift();}
    S.rt={m:histM.reduce((a,b)=>a+b,0)/histM.length,r:histR.reduce((a,b)=>a+b,0)/histR.length};}
  questTimer+=dt;
  if(questTimer>=.5){questTimer=0;
    S.qd=S.qd||{};
    QUESTS.forEach((q,i)=>{if(S.qd[i])return;const [c,g]=q.p();if(c<g)return;S.qd[i]=1;const rw=q.rw*(pk('p_quest')?3:1);S.money+=rw;S.quest=Object.keys(S.qd).length;hostToast(`✅ Ziel erreicht: ${q.d} (+${money(rw)})`,'good','quest');});
    if(S.qd[QUESTS.length-1]&&!S.won){S.won=1;showWin();broadcast({t:'win'});}}
  saveTimer+=dt;if(saveTimer>=10){saveTimer=0;save();}
  netTimer+=dt;if(conns.length&&(netTimer>=.25||sendSoon)){netTimer=0;sendSoon=false;broadcast({t:'snap',s:serialize(),p:players});}
}
function tickMarket(){
  if(S.mkt&&--S.mkt.t>0)return;
  const pool=IKEYS.filter(k=>{if(ORE_ITEM.includes(k))return true;const rk=RKEYS.find(r=>RECIPES[r].out[k]);const r=RECIPES[rk];return r&&recUnlocked(r)&&(!BUILD[r.m].req||sk(BUILD[r.m].req));});
  const prev=S.mkt&&S.mkt.i;let i,g=0;do{i=pool[Math.floor(Math.random()*pool.length)];}while(pool.length>1&&i===prev&&g++<20);
  S.mkt={i,t:150};hostToast(`📈 Marktnachfrage: ${ITEMS[i].n} wird gerade für ×${mktMult(i)} verkauft!`,'good');
}
function save(){try{const o=serialize();o.savedAt=Date.now();localStorage.setItem(SAVE_KEY,JSON.stringify(o));}catch(e){}}
addEventListener('beforeunload',()=>{if(running&&isHost)save();});
let simLast=performance.now(),simAcc=0;
setInterval(()=>{
  const now=performance.now();let dt=(now-simLast)/1000;simLast=now;if(!running)return;
  dt=Math.min(dt,10);simAcc+=dt;let n=0;
  while(simAcc>=TICK&&n<220){tick(TICK);simAcc-=TICK;n++;}
  if(n)lastTickAt=now;
  if(simAcc>TICK)simAcc=0;
  if(isHost)hostPeriodic(dt);
  else{curTimer+=dt;if(curTimer>=.1&&hostConn&&hostConn.open){curTimer=0;const p=players[myPid];if(p)hostConn.send({t:'cur',x:p.x,z:p.z,tx:p.tx,ty:p.ty});}}
},TICK*1000);

let lastFrame=performance.now();
function frame(now){
  requestAnimationFrame(frame);
  const dt=Math.min(.1,(now-lastFrame)/1000);lastFrame=now;
  updateCamera(dt);
  if(running){
    if(S.seed!==worldSeed){buildWorld();closeInfo();tool=null;setGhost(null);buildRec='gear';buildFlt=null;}
    else if(areaR()!==curArea)drawGround();
    syncMeshes();animBuildings(dt,now/1000);renderItems();
    const me=players[myPid];
    if(me&&hover){me.x=hover.wx;me.z=hover.wz;me.tx=hover.x;me.ty=hover.y;}
    updateDrones(dt,now/1000);
    if(hover&&hover.x>=0&&hover.y>=0&&hover.x<W&&hover.y<H){
      const [wx,wz]=tileW(hover.x,hover.y);hlMesh.visible=!ghost;hlMesh.position.x=wx;hlMesh.position.z=wz;
      hlMesh.material.color.setHex(tool==='rm'?0xff4a3a:0xffffff);
      if(ghost){ghost.visible=true;ghost.position.set(wx,0,wz);ghost.rotation.y=-rot*Math.PI/2;const e=canPlace(ghostType,hover.x,hover.y);const m=(e&&e!=='Platz belegt')?ghostBad:ghostOk;ghost.traverse(o=>{if(o.isMesh)o.material=m;});}
    }else{hlMesh.visible=false;if(ghost)ghost.visible=false;}
    uiTimer+=dt;
    if(uiTimer>=.15){uiTimer=0;
      $('vMoney').textContent=money(S.money);$('vRp').textContent=fmt(S.rp);
      $('vMRate').textContent=S.rt.m>0?` +${money(S.rt.m)}/s`:'';$('vRRate').textContent=S.rt.r>0?` +${fmt(S.rt.r)}/s`:'';
      renderHotbar();renderToolopts();renderQuests();renderInfo();renderTree();renderHint();
      $('vMkt').textContent=S.mkt&&ITEMS[S.mkt.i]?`📈 ${ITEMS[S.mkt.i].n} ×${mktMult(S.mkt.i)} · ${Math.floor(S.mkt.t/60)}:${String(Math.max(0,S.mkt.t%60)).padStart(2,'0')}`:'';}
    renderTip();
  }
  renderer.render(scene,camera);
}

// ============================================================ START
function startGame(){
  running=true;buildWorld();
  cam.tx=.5;cam.tz=.5;cam.tyaw=cam.yaw=.6;cam.tdist=22;
  $('menu').hidden=true;$('hud').hidden=false;
  renderHotbar();renderRoom();renderQuests();
  try{localStorage.setItem('fabrikkoop_name',myName());}catch(e){}
  let seen=null;try{seen=localStorage.getItem('fabrikkoop_seenhelp');}catch(e){}
  if(!seen){$('help').hidden=false;try{localStorage.setItem('fabrikkoop_seenhelp','1');}catch(e){}}
  simLast=performance.now();
}
function hostStart(fresh){
  isHost=true;myPid='host';
  let loaded=null;
  if(!fresh){try{const raw=localStorage.getItem(SAVE_KEY);if(raw)loaded=JSON.parse(raw);}catch(e){loaded=null;}}
  if(loaded&&loaded.b){S=deser(loaded);ORE=genOre(S.seed);rebuildIndex();
    const off=Math.min(pk('p_offline')?28800:3600,(Date.now()-(loaded.savedAt||Date.now()))/1000);
    if(off>30){const m0=S.money,r0=S.rp,st=off>3600?.5:.2;const steps=Math.floor(off/st);for(let i=0;i<steps;i++)tick(st);
      if(S.money-m0>=1||S.rp-r0>=1)setTimeout(()=>toast(`💤 Offline-Fortschritt (${fmtTime(off)}): +${money(S.money-m0)}, +${fmt(S.rp-r0)} 🔬`,'good'),600);}
  }else newGame();
  players={host:{name:myName(),color:PCOLORS[0],x:.5,z:.5,tx:-1,ty:-1}};
  startGame();startHostNet();
}
try{$('inName').value=localStorage.getItem('fabrikkoop_name')||'';}catch(e){}
try{const raw=localStorage.getItem(SAVE_KEY);if(raw){const o=JSON.parse(raw);$('saveInfo').textContent=`💾 Spielstand gefunden: ${money(o.money)} · ${o.b.length} Gebäude · ${fmtTime(o.time||0)} gespielt`;}}catch(e){}
$('btnHost').onclick=()=>hostStart(false);
$('btnNew').onclick=()=>{let has=false;try{has=!!localStorage.getItem(SAVE_KEY);}catch(e){}if(has&&!confirm('Spielstand wirklich löschen und neu anfangen?'))return;try{localStorage.removeItem(SAVE_KEY);}catch(e){}hostStart(true);};
$('btnJoin').onclick=()=>joinGame($('inCode').value);
$('inCode').addEventListener('keydown',e=>{if(e.key==='Enter')joinGame($('inCode').value);});
// menu background preview world
S={seed:12345,skills:{core:1},b:[],money:0,rp:0,stats:{del:{}},rt:{m:0,r:0}};ORE=genOre(12345);buildWorld();
requestAnimationFrame(frame);
