// Five themes. Each is 16 bars of 16 steps on two TIA voices.
// A token is an instrument prefix plus a note. "-" sustains, "." rests.
// Voice 1 carries drums and bass: k, s and t hit a drum, then finish the step as bass.
const bar=s=>s.trim().split(/\s+/);
const song=(...bars)=>bars.flatMap(b=>{const t=bar(b);if(t.length!==16)throw Error(t.length+' steps: '+b);return t});
// w: waveform (AUDC). v: volume per frame. c/n: fixed waveform/divider for the leading frames.
const drums=(w,o={})=>({
 k:{w,hold:'h',c:[14,14,14],n:[2,4,6],v:[13,13,10,8,7,6,5,5]},
 s:{w,hold:'h',c:[12,8,8,8,8],n:[22,5,7,8,6],v:[11,12,9,7,4,4,4,3]},
 t:{w,hold:'h',c:[8,8],n:[1,1],v:[5,3,7,6,6,5,5,4]},
 b:{w,hold:'h',v:[9,9,8,7,6,6,5,5]},
 h:{w,hold:'h',v:[5,5,5,5,5,5,5,5]},
 q:{w,hold:'h',v:[9,8,6,4,2,1,0,0]},
 ...o});

// 1. Pursuit in F minor. Octave bass under a three-against-four arpeggio.
const run=(r,o)=>`k${r} q${r} t${r} b${r} s${r} q${r} b${o} q${r} k${r} q${r} k${r} b${r} s${r} q${r} b${o} b${o}`;
const roll=(a,b,c,d)=>`${a} ${b} ${c} ${a} ${b} ${c} ${a} ${b} ${a} ${b} ${c} ${a} ${b} ${c} ${d} ${b}`.replace(/(\S+)/g,'p$1');
const reckoning={title:'Dead Reckoning',offset:0,frames:[7],pal:[6],
 lead:{
  l:{w:12,hold:'m',v:[8,9,8,8,7,7,6,6]},m:{w:12,hold:'m',v:[6,6,6,5,5,5,5,5]},
  p:{w:12,hold:'m',v:[8,7,6,4,3,2,1,1]},
  z:{w:1,hold:'y',v:[8,8,7,7,6,6,5,5]},y:{w:1,hold:'y',v:[5,5,5,5,4,4,4,4]}},
 bass:drums(1),
 v0:song(
  roll('F4','C4','Ab3','Eb4'),roll('F4','C4','Ab3','Eb4'),
  roll('F4','Db4','Ab3','Eb4'),roll('Eb4','Db4','G3','F4'),
  'lF4 - - - - - lEb4 - lF4 - - - lC4 - - -',
  'lEb4 - - - - - lDb4 - lC4 - - - lAb3 - lC4 -',
  'lDb4 - - - - - lC4 - lDb4 - lEb4 - lF4 - lDb4 -',
  'lE4 - - - - - lC4 - lE4 - - - lC5 - - -',
  'zBb3 - - - zF4 - - - zF4 - zAb4 - zF4 - zBb3 -',
  'lDb4 - - lF4 - - lDb4 - lF4 - - lDb4 - - lC4 -',
  'zAb4 - - - zF4 - - - zC4 - zF4 - zAb4 - zC5 -',
  'zC5 - - zAb4 - - zF4 - zC4 - - zAb3 - - zC4 -',
  'lDb4 - pF4 pAb3 lDb4 - pF4 pAb3 lEb4 - pF4 pDb4 lF4 - pDb4 pAb3',
  'lEb4 - pDb4 pG3 lEb4 - pDb4 pG3 lF4 - pEb4 pDb4 lEb4 - pDb4 pG3',
  'lE4 - pC4 pG3 lE4 - pC4 pG3 lC5 - pE4 pC4 lE4 - pC4 pG3',
  'lC5 - - - pE4 pC4 pG3 pC4 pE4 pC4 pE4 pC5 pE5 pC5 pE4 pC4'),
 v1:song(
  run('F2','F3'),run('F2','F3'),run('Db2','Db3'),run('Eb2','Bb2'),
  run('F2','F3'),run('Ab2','Ab3'),run('Db2','Db3'),run('C2','C3'),
  run('Bb2','Bb3'),run('Bb2','F3'),run('F2','F3'),run('F2','C3'),
  run('Db2','Db3'),run('Eb2','Bb2'),run('C2','C3'),
  'kC2 qC2 tC2 bC2 sC2 qC2 bC3 qC2 kC2 kC2 sC2 bC2 sC2 sC2 sC3 sC3')};

// 2. Metal in E. Both voices share one buzz waveform, so 24:16 makes an exact power chord.
const A='kE1 tE1 kE1 kE1 sE1 tE1 kE1 kE1 kE1 tE1 kE1 tE1 sE1 tE1 kE1 kE1';
const five=(r,x)=>`k${r} - k${r} h${x} s${r} - h${x} k${r} k${r} - k${r} h${x} s${r} - k${r} k${r}`;
const chain={title:'Chainfeed',offset:46,frames:[6],pal:[5],
 lead:{
  g:{w:6,hold:'r',v:[11,11,10,10,9,9,9,8]},r:{w:6,hold:'r',v:[8,8,8,8,7,7,7,7]},
  m:{w:6,hold:'r',v:[11,9,6,3,1,0,0,0]},
  o:{w:6,hold:'x',v:[9,9,8,8,7,7,7,6]},x:{w:6,hold:'x',v:[6,7,6,7,6,7,6,7]}},
 bass:drums(6,{h:{w:6,hold:'h',v:[7,7,7,7,6,6,6,6]}}),
 v0:song(
  'mE1 . mE1 mE1 gG1 . mE1 mE1 gBb1 - gA1 - gG1 . mE1 mE1',
  'mE1 . mE1 mE1 gB1 . mE1 mE1 gC2 - gB1 - gG1 - gD1 -',
  'mE1 . mE1 mE1 gG1 . mE1 mE1 gBb1 - gA1 - gG1 . mE1 mE1',
  'gC2 - - mE1 gB1 - - mE1 gA1 - gBb1 - gA1 - gG1 -',
  'mE1 . mE1 mE1 gG1 . mE1 mE1 gBb1 - gA1 - gG1 . mE1 mE1',
  'mE1 . mE1 mE1 gB1 . mE1 mE1 gC2 - gB1 - gG1 - gD1 -',
  'mE1 mE1 gE2 mE1 mE1 gG2 mE1 mE1 gA2 mE1 mE1 gG2 mE1 mE1 gE2 mE1',
  'gC2 - gB1 - gBb1 - gA1 - gG1 - - - gD1 - - -',
  'gB1 - - - - - - - - - - - gE2 - gG2 -',
  'gG2 - - - - - - - gE2 - - - gG2 - gE2 -',
  'gA1 - - - - - - - gE2 - - - gA2 - gE2 -',
  'gE2 - - - - - - - gA2 - gG2 - gE2 - - -',
  'oB3 - - - oE4 - - - oB3 - oG3 - oE3 - - -',
  'oG3 - - - oE3 - oG3 - oB3 - - - oG3 - oE3 -',
  'oE3 oB2 oA2 oE3 oB2 oA2 oE3 oB2 oG3 oE3 oB2 oG3 oE3 oB2 oB3 oG3',
  'oE4 - - - - - - - gBb1 - gA1 - gG1 - gD1 -'),
 v1:song(A,A,A,'kE1 - tE1 kE1 sE1 - tE1 kE1 kE1 - kE1 - sE1 - sE1 -',
  A,A,'kE1 kE1 sE1 kE1 kE1 sE1 kE1 kE1 sE1 kE1 kE1 sE1 kE1 kE1 sE1 kE1',
  'kC2 - sB1 - kBb1 - sA1 - kG1 - sG1 sG1 sD1 sD1 sD1 sD1',
  five('E1','E1'),five('C2','C2'),five('D1','D1'),five('A1','A1'),
  five('E1','E1'),five('C2','C2'),five('D1','D1'),
  'kE1 kE1 kE1 kE1 sE1 kE1 kE1 kE1 sBb1 - sA1 - sG1 sG1 sD1 sD1')};

// 3. Dread in D. A heartbeat, a drone and a bell that repeats into the distance.
const beat=(r,x='.')=>`k${r} - - k${r} - - . . . . . . ${x} . . .`;
const standby={title:'Cold Standby',offset:-14,frames:[8],pal:[7],
 lead:{
  l:{w:4,hold:'m',v:[8,7,6,6,5,5,4,4]},m:{w:4,hold:'m',v:[3,3,3,2,2,2,2,2]},
  e:{w:4,hold:'f',v:[4,3,3,3,2,2,2,2]},f:{w:4,hold:'f',v:[1,1,1,1,1,1,1,1]},
  o:{w:12,hold:'n',v:[2,3,4,5,6,6,6,6]},n:{w:12,hold:'n',v:[5,5,5,5,5,5,5,5]},
  d:{w:12,hold:'n',v:[4,4,3,3,2,2,1,1]}},
 bass:drums(6,{
  k:{w:6,hold:'h',c:[14,14,14,14],n:[3,5,7,8],v:[11,10,8,6,5,5,5,4]},
  s:{w:6,hold:'h',c:[8,8,8,8,8,8,8,8],n:[14,18,22,26,28,30,31,32],v:[8,7,6,5,4,3,2,1]},
  b:{w:6,hold:'h',v:[2,3,4,5,6,6,6,6]},h:{w:6,hold:'h',v:[4,4,4,4,3,3,3,3]},
  t:{w:6,hold:'h',c:[8,8,8,8,8,8,8,8],n:[2,2,2,2,2,2,2,2],v:[3,1,0,0,2,1,0,0]}}),
 v0:song(
  '. . . . . . . . lA5 - - eA5 - - . .',
  '. . . . . . . . lAb5 - - eAb5 - - . .',
  '. . . . . . . . lA5 - - eA5 lD5 - - eD5',
  '- - . . . . . . . . . . . . . .',
  'oD4 - - - - - - - oEb4 - - - - - - -',
  'oD4 - - - - - - - oDb4 - - - - - - -',
  'oD4 - - - - - - - oG3 - - - - - - -',
  'oA3 - - - - - - - - - - - dA3 . . .',
  'lD5 - eD5 lAb5 - eAb5 lA5 - eA5 - lE5 - eE5 - . .',
  'lD5 - eD5 lAb5 - eAb5 lB5 - eB5 - lA5 - eA5 - . .',
  'lD5 - eD5 lAb5 - eAb5 lA5 - eA5 - lE5 - eE5 - . .',
  'oEb4 - - dEb4 - - oD4 - - dD4 - - . . . .',
  'oD4 - - - oEb4 - - - oE4 - - - oEb4 - - -',
  'oD4 - - - oDb4 - - - oA3 - - - oG3 - - -',
  'lA5 eA5 lAb5 eAb5 lA5 eA5 lAb5 eAb5 lD5 - - eD5 - - . .',
  '. . . . . . . . . . . . . . . .'),
 v1:song(
  beat('D1'),beat('D1','t'),beat('D1'),beat('D1','s'),
  'kD1 - - kD1 - - - - bG1 - - - - - - -','kD1 - - kD1 - - - - bE1 - - - - - - -',
  'kD1 - - kD1 - - - - bE1 - - - - - - -','kD1 - - kD1 - - - - s - . . t . t .',
  'kD1 - t kD1 - t . t s . t . kD1 . t .','kD1 - t kD1 - t . t s . t . kD1 . t t',
  'kG1 - t kG1 - t . t s . t . kG1 . t .','kE1 - t kE1 - t . t s . t . s . s .',
  'kD1 - kD1 - kD1 - kD1 - kD1 - kD1 - kD1 - kD1 -','kG1 - kG1 - kG1 - kG1 - kE1 - kE1 - kE1 - kE1 -',
  beat('D1','t'),'kD1 - - kD1 - - - - - - . . s . . .')};

// 4. Swung funk in F. The chord stabs cycle through four pitches, one per frame.
const stab=n=>({w:12,hold:null,c:Array(8).fill(12),n:Array.from({length:8},(_,i)=>n[i%n.length]),v:[7,8,7,7,5,4,2,1]});
const pocket={title:'Pickpocket',offset:0,frames:[9,7],pal:[7,6],
 lead:{
  f:stab([15,12,10,17]),b:stab([18,15,10,15]),c:stab([20,16,10,17]),
  p:{w:1,hold:'y',v:[8,7,6,5,4,3,2,1]},y:{w:1,hold:'y',v:[5,5,5,5,4,4,4,4]},
  l:{w:12,hold:'m',v:[8,8,8,7,7,6,6,6]},m:{w:12,hold:'m',v:[6,6,5,5,5,5,4,4]}},
 bass:drums(1),
 v0:song(
  '. . . . f . . f . . . . f . . .',
  '. . . . f . . f . . f . . . pAb3 pBb3',
  '. . . . f . . f . . . . f . . .',
  '. . pC4 . pAb3 . pF3 . pAb3 pBb3 . pC4 - . pF4 .',
  '. . . . b . . b . . . . b . . .',
  '. . . . b . . b . . b . . . pAb3 pBb3',
  '. . . . f . . f . . . . f . . .',
  '. . pC4 . pF4 . pC4 . pBb3 pAb3 . pF3 - . . .',
  'lF4 - - lEb4 . lF4 . lC4 - - . lAb3 lC4 - . .',
  'lF4 - - lEb4 . lF4 . lC5 - - . . lF4 - lEb4 .',
  'lD4 - - lF4 . lD4 . lC4 - - . lD4 lF4 - . .',
  'lD4 - lF4 - . lC5 . lF4 - - . lD4 lC4 - lAb3 .',
  'c . . c . . c . . . c . c . . .',
  'b . . b . . b . . . b . b . . .',
  'pF4 . pC4 pAb3 . pC4 . pF4 . pAb4 pF4 . pC4 . pAb3 pBb3',
  'c . . . c . . . pF3 pAb3 pBb3 pC4 pF4 - pC5 -'),
 v1:song(
  'kF2 - . qF2 sC3 . qEb2 bF2 - kF2 . qAb2 sBb2 qB2 bC3 -',
  'kF2 - . qF2 sC3 . qEb2 bF2 - kF2 . qEb2 s t qC2 qEb2',
  'kF2 - . qF2 sC3 . qEb2 bF2 - kF2 . qAb2 sBb2 qB2 bC3 -',
  'kF2 - t kF2 s t kF2 t k t kC2 t s t qC2 qEb2',
  'kBb2 - . qBb2 sF3 . qAb2 bBb2 - kBb2 . qAb2 sF2 . qAb2 qA2',
  'kBb2 - . qBb2 sF3 . qAb2 bBb2 - kBb2 . qAb2 s t qEb2 qEb2',
  'kF2 - . qF2 sC3 . qEb2 bF2 - kF2 . qAb2 sBb2 qB2 bC3 -',
  'kF2 - t kF2 s t kF2 t k t kC2 t s t qC2 qEb2',
  'kF2 - t qF2 sF3 t qEb2 bF2 t kF2 kF2 t sC3 t qC2 qEb2',
  'kF2 - t qF2 sF3 t qEb2 bF2 t kF2 kF2 t sAb2 t qA2 qBb2',
  'kBb2 - t qBb2 sBb3 t qAb2 bBb2 t kBb2 kBb2 t sF3 t qF2 qAb2',
  'kBb2 - t qBb2 sBb3 t qAb2 bBb2 t kBb2 kBb2 t sAb2 t qF2 qEb2',
  'kC2 - t qC2 sC3 t qC2 bC2 t kC2 kC2 t sC3 t qC2 qC3',
  'kBb2 - t qBb2 sBb3 t qAb2 bBb2 t kBb2 kBb2 t sF3 t qAb2 qBb2',
  'kF2 - . qF2 sC3 . qEb2 bF2 - kF2 . qAb2 sBb2 qB2 bC3 -',
  'kC2 . t t sC2 . t t kF2 qAb2 sBb2 qB2 sC3 s s s')};

// 5. An escape in C major with borrowed A-flat and B-flat chords.
const hop=(r,x)=>`k${r} . t${r} q${x} s${r} . q${x} q${r} k${r} k${r} t${x} . s${r} . q${x} t${r}`;
const theme='lE5 - lG5 - - - lA5 - lG5 - - - lE5 - lC5 -';
const floor={title:'Top Floor',offset:0,frames:[6],pal:[5],
 lead:{
  l:{w:4,hold:'m',v:[7,7,7,6,6,5,5,5]},m:{w:4,hold:'n',v:[5,5,4,4,4,4,3,3]},n:{w:4,hold:'n',v:[3,3,3,3,3,3,3,3]},
  p:{w:4,hold:'n',v:[6,5,4,3,2,1,0,0]}},
 bass:drums(1),
 v0:song(
  theme,
  'lA5 - - - lC6 - - - lA5 - lG5 - lE5 - - -',
  'lA5 - - - lG5 - lA5 - lC6 - - - lA5 - lG5 -',
  'lBb5 - - - lA5 - lG5 - lD5 - - - lE5 - lG5 -',
  theme,
  'lA5 - - - lC6 - - - lE6 - - - lC6 - lA5 -',
  'lC6 - - lA5 - - lG5 - lA5 - lC6 - lE6 - - -',
  'lBb5 - - lG5 - - lD5 - lBb5 - - - pC5 pD5 pE5 pG5',
  'lAb5 - - - lC6 - - - lAb5 - lG5 - lEb5 - - -',
  'lBb5 - - - lD5 - - - lBb5 - lA5 - lG5 - - -',
  'lG5 - - - lE5 - lG5 - lC6 - - - lG5 - - -',
  'lE6 - - - lC6 - lG5 - lE5 - - - pC5 pD5 pE5 pG5',
  theme,
  'lA5 - - - lC6 - - - lA5 - lG5 - lA5 - lC6 -',
  'lAb5 - - - lC6 - lAb5 - lBb5 - - - lG5 - lBb5 -',
  'lC6 - - - - - lG5 - lE5 - - - . . . .'),
 v1:song(
  hop('C2','C3'),hop('A2','C3'),hop('F2','F3'),hop('Bb2','F3'),
  hop('C2','C3'),hop('A2','C3'),hop('F2','C3'),
  'kBb2 . tBb2 qF3 sBb2 . qF3 qBb2 kBb2 kBb2 sBb3 . sBb2 sBb2 sBb3 sBb3',
  hop('Ab2','Ab3'),hop('Bb2','Bb3'),hop('C2','C3'),
  'kC2 . tC2 qC3 sC2 . qC3 qC2 kC2 kC2 sC3 . sC2 sC2 sC3 sC3',
  hop('C2','C3'),hop('F2','F3'),
  'kAb2 . tAb2 qAb3 sAb2 . qAb3 qAb2 kBb2 kBb2 tBb3 . sBb2 . qBb3 tBb2',
  'kC2 - - - sC2 . kC2 . kC2 . qC3 . sC2 sC2 sC3 sC3')};

// Compile a voice to one byte per step (instrument in the top three bits, divider
// below) and eight frames per instrument of waveform, volume and fixed divider.
const semitones={C:0,Db:1,D:2,Eb:3,E:4,F:5,Gb:6,G:7,Ab:8,A:9,Bb:10,B:11};
const cycle={4:2,12:6,1:15,6:31};
function divider(note,w,offset){
 const [,name,octave]=note.match(/^([A-G]b?)(\d)$/);
 const hz=440*2**((semitones[name]+12*(+octave+1)-69+offset/100)/12);
 const n=Math.round(31440/cycle[w]/hz);
 if(n<1||n>32||Math.abs(1200*Math.log2(31440/cycle[w]/n/hz))>20)throw Error(note+' is out of tune on waveform '+w);
 return n;
}
function compile(instruments,tokens,offset){
 const keys=['.',...Object.keys(instruments)];
 if(keys.length>8)throw Error('too many instruments');
 const Ctl=[],Vol=[],Fixed=[];
 for(const k of keys){
   const d=instruments[k]||{w:0,v:Array(8).fill(0)};
   for(let age=0;age<8;age++){
     const n=d.n?.[age];
     Ctl.push(d.c?.[age]??d.w);Vol.push(d.v[age]);Fixed.push(n?n-1|128:0);
   }
 }
 // A bare drum keeps the previous pitch.
 let key='.',n=1;
 const Notes=tokens.map(t=>{
   if(t==='-')key=instruments[key]?.hold||'.';
   else if(t==='.')key='.';
   else{
     key=t[0];
     if(!instruments[key])throw Error('unknown instrument '+t);
     if(t.length>1)n=divider(t.slice(1),instruments[key].w,offset);
   }
   return keys.indexOf(key)<<5|(n-1);
 });
 return {Notes,Ctl,Vol,Fixed};
}
const tracks={reckoning,chain,standby,pocket,floor};
for(const t of Object.values(tracks))t.voices=[compile(t.lead,t.v0,t.offset),compile(t.bass,t.v1,t.offset)];
// Order used by the cartridge: four floors, title, lost, clear.
const playlist=['reckoning','reckoning','pocket','chain','standby','standby','floor'];
module.exports={tracks,playlist};
