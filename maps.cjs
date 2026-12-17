// Each pair of decks shares one 16 by 16 ray grid. Numbers mark sentries.
// The two sides of a false wall differ between the drawing and collision grids.
const decks=[
[
'################',
'#.....1.########',
'#.S..0.......2.#',
'#..##########..#',
'#######X#####.M#',
'#E..3.#?######.#',
'#####.....K....#',
'################'
],
[
'################',
'#E.3..##..0...S#',
'#####K##.####..#',
'#####.##.#######',
'###X?2##1#######',
'#####.##.#######',
'#####..M.#######',
'################'
],
[
'################',
'#....K.#M.1...0#',
'#.####.#.####..#',
'#3?X##.2.#####.#',
'#.############.#',
'#E#########....#',
'###########S...#',
'################'
],
[
'################',
'#.....0.#..2.K.#',
'#S.####.#.####.#',
'#######.#.####.#',
'#######1#.?X##3#',
'#######.#.####.#',
'#######.M.##E..#',
'################'
]];
const starts=[252,128,0,192];
const items='0123KMXE';
const axes=['yxyy','yyxy','yyxy','xyxx'];
const xy=(i)=>[(i&15)*16+8,(i>>4)*16+8];
const grids=[0,2].map(i=>decks[i].concat(decks[i+1]).join(''));
const index=(d,c)=>decks[d].join('').indexOf(c)+(d&1)*128;
const point=(d,c)=>xy(index(d,c));
const solid=c=>c==='#'||c==='?';
for(const [i,map] of decks.entries()){
 if(map.some(row=>row.length!==16||!row.startsWith('#')||!row.endsWith('#')))throw Error('bad border '+i);
 const plan=map.join(''),n=plan.indexOf('X');
 if([1,-1,16,-16].map(k=>plan[n+k]).sort().join('')!=='###?')throw Error('exposed cache '+i);
 const seen=new Set([plan.indexOf('S')]);
 for(const p of seen)for(const k of [1,-1,16,-16])if(plan[p+k]!=='#')seen.add(p+k);
 if(seen.size!==[...plan].filter(c=>c!=='#').length)throw Error('unreachable tile '+i);
 for(const c of items+'S?')if(map.join('').split(c).length!==2)throw Error('missing '+c+' deck '+i);
}
const steps=[1,16,-1,-16];
function flood(plan,from){
 const dist=[];
 dist[plan.indexOf(from)]=0;
 const queue=[plan.indexOf(from)];
 for(const i of queue)for(const k of steps){
   const j=i+k;
   if(plan[j]==='#'||dist[j]!=null)continue;
   dist[j]=dist[i]+1;
   queue.push(j);
 }
 return dist;
}
const goals='012K3E';
const routes=[],cells=[],paints=[];
for(const [i,map] of decks.entries()){
 const plan=map.join(''),distance=flood(plan,'S');
 const fields=[...goals].map(c=>flood(plan,c));
 const cuts=[[6,11,18,24],[5,13,21],[5,13,18,25],[6,13,20,28]][i];
 const hue=d=>cuts.filter(n=>n<=d).length;
 for(let j=0;j<128;j++){
   const d=distance[j];
   if(d==null){cells.push(0);paints.push(0);continue;}
   cells.push(routes.length);
   paints.push(hue(d));
   routes.push(fields.map(dist=>{
     if(!dist[j])return 0;
     const dir=steps.findIndex(k=>dist[j+k]===dist[j]-1);
     if(dir<0)throw Error('no route');
     return dir*64;
   }));
 }
}
module.exports={decks,starts,grids,items,axes,xy,point,solid,goals,routes,cells,paints};
