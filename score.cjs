// Red Shift. Each group is a beat at 120 BPM. Dashes sustain a note.
// The TIA pure tone runs at the audio clock divided by six and by n.
const period={e:32,f:30,g:27,a:24,b:21,C:20,D:18,E:16,F:15,A:12,H:10};
const bars=[
 // Question
 ['E--. E-A- --FE D-C-', 'a..a ..C. a... g...'],
 ['D--- --.C D-E- D---', 'g... b.g. g... b.g.'],
 ['C--. C-F- --ED C-a-', 'f..f ..a. f... a...'],
 ['b--- --a- b--- ....', 'e... b.e. e..e ..b.'],
 // Answer
 ['E--. E-A- --FE D-C-', 'a..a ..C. a... g...'],
 ['D--- --.C D-E- F---', 'g... b.g. g... f.a.'],
 ['E--D C--- D-C- b---', 'a... f.a. g... e...'],
 ['a--- ---- .... a-C-', 'e..e ..a. C.a. e...'],
 // Bridge
 ['F--- E-F- A--- --.A', 'f... a.f. f..f ..a.'],
 ['H--- --A- F-E- D---', 'a..a ..C. f... g...'],
 ['F--- E-D- C--- D-C-', 'f... a... f..f g...'],
 ['b--- C-D- E--- ....', 'e... g... e..e ..b.'],
 // Return
 ['E--. E-A- --FE D-C-', 'a..a ..C. a... g...'],
 ['D--- --.C D-E- F---', 'g... b.g. g... f.a.'],
 ['E--D C-a- C-b- b---', 'a... f... e... e.b.'],
 ['a--- ---- ---- ....', 'e..e ..C. a... e...']
];
module.exports=function score(ntsc){
 const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
 const rate=ntsc?60:50;
 const row=seq(256,i=>Math.floor(8*i/rate)&31);
 const age=seq(256,i=>Math.floor(8*(8*i%rate)/rate));
 function voice(channel){
   const pitch=[],volume=[];
   const notes=bars.map(pair=>pair[channel].replaceAll(' ','')).join('');
   if(notes.length!==256)throw Error('score length');
   const shapes=[];
   let note,tied;
   const steps=Array.from(notes,(c,i)=>{
     if(c!=='-'){note=c;tied=0;}else tied++;
     if(c!=='.'&&!period[note])throw Error('unknown note '+note);
     pitch.push((period[note]||32)-1);
     const sustain=notes[i+1]==='-';
     const env=c==='.'?Array(8).fill(0):
       channel?[5,5,4,4,3,3,2,1]:
       tied>=6?Array(8).fill(0):
       tied===5?[1,1,1,0,0,0,0,0]:
       tied>=3?(sustain?[2,2,2,2,2,2,2,2]:[2,2,2,1,1,1,0,0]):
       tied?(sustain?[4,4,4,3,3,3,3,3]:[3,3,3,3,2,2,1,0]):
       sustain?[6,7,6,6,5,5,4,4]:[6,6,5,5,4,3,2,0];
     let shape=shapes.indexOf(env.join());
     if(shape<0){shape=shapes.push(env.join())-1;volume.push(...env);}
     return shape*8;
   });
   return [pitch,steps,volume];
 }
 return [row,age,...voice(0),...voice(1)];
};
