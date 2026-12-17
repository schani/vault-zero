// Each pair of decks shares one 16 by 16 ray grid. Numbers mark sentries.
// The two sides of a false wall differ between the drawing and collision grids.
const decks=[
[
'################',
'#.....1.#K..####',
'#.S..0..###.##2#',
'#..####.###.##.#',
'#######..M.J...#',
'#######?###.####',
'#######X###.3.E#',
'################'
],
[
'################',
'##2.....######X#',
'#K#####.######?#',
'#.#####.###...S#',
'#...M..J....0..#',
'#######.####1..#',
'#E..3...########',
'################'
],
[
'################',
'#X#S.0.######2.#',
'#?####.#######.#',
'#.....J........#',
'#.####.#########',
'#1####.#########',
'#...K#..M..3..E#',
'################'
],
[
'################',
'#2####...0...1.#',
'#.####.#######.#',
'#.#...J...M..#.#',
'#.#.##.#####.#K#',
'#.#.##.#####.###',
'#...##S#E.3..?X#',
'################'
]];
const starts=[252,110,0,192];
const items='0123KMXE';
const axes=['yxyx','yxyy','yxxy','yyxy'];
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
// Paint the walkable graph by distance from S. A hidden cache is a stub.
const steps=[1,16,-1,-16];
function distances(plan,start,blocked=-1){
 const distance=[],queue=[start];
 distance[start]=0;
 for(const i of queue)for(const step of steps){
   const next=i+step;
   if(next===blocked||plan[next]==='#'||distance[next]!=null)continue;
   distance[next]=distance[i]+1;
   queue.push(next);
 }
 return distance;
}
const paints=[],length=16;
let lastFork=length;
for(const [d,rows] of decks.entries()){
 const plan=rows.join(''),hub=plan.indexOf('J');
 if(hub<0||plan.lastIndexOf('J')!==hub)throw Error('junction '+d);
 const depth=distances(plan,plan.indexOf('S'));
 if(!(depth[hub]<lastFork))throw Error('fork must move earlier on floor '+(d+1));
 lastFork=depth[hub];
 const seen=new Set([hub]);
 for(const step of steps){
   const first=hub+step;
   if(solid(plan[first])||seen.has(first))throw Error('connected branches '+d);
   const arm=distances(plan,first,hub);
   const tiles=Array.from(arm.keys()).filter(i=>arm[i]!=null);
   for(const i of tiles)seen.add(i);
   const contents=tiles.map(i=>plan[i]).join('').replace(/[.?]/g,'');
   const goals=contents.match(/[SKE]/g)||[];
   if(goals.length>1||(!goals.length&&!/^[0-3]$/.test(contents)))throw Error('branch '+contents);
   if(goals[0]==='S')continue;
   const end=plan.indexOf(goals[0]||contents);
   if(depth[end]!==length||tiles.some(i=>depth[i]>length))throw Error('branch length '+d+' '+contents+' '+depth[end]);
 }
 for(let i=0;i<128;i++)paints.push(((depth[i]??0)+1)>>2);
}
module.exports={decks,starts,grids,items,axes,xy,point,solid,paints};
