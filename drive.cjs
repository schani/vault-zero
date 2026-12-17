const {decks,items,point}=require('./maps.cjs');
const {abs,floor,round,atan2,PI,hypot}=Math;
let pathTime=0,prev=-1,task=0,first=true;
const route=process.argv.includes('shortcut')?['01K3E','01K3E','01K3E','01K3E']:['01X2K3E','01K23E','01K23E','01K23E'];
const wrap=x=>((128+x)&255)-128;
function navigate(f,peek,ntsc){
 const read=i=>peek(i),d=read(226),mode=read(234),alive=read(228);
 if(mode===1)return f>=(ntsc?74:60)?16:0;
 if(mode===2)throw Error('player down '+f);
 if(mode===3)return 0;
 if(prev!==d){task=0;prev=d;pathTime=0;}
 const x=read(220),y=read(221),theta=read(222),target=read(240),seen=read(243);
 const info=()=>[f,d,task,x,y,theta,alive,target,read(241),seen,read(233)];
 
 let goal=route[d][task];
 if(!(alive&1<<items.indexOf(goal))){
   console.log('cleared',goal,info().join(' '));
   task++;pathTime=0;goal=route[d][task];
 }
 if(pathTime++>1100)throw Error('stuck '+goal+' '+info().join(' '));
 const turn=delta=>delta>0?8:4;
 const [u,v]=point(d,goal);
 const cell=(x>>4)+16*(y>>4&7),map=decks[d].join(''),dest=map.indexOf(goal);
 const at=items.indexOf(goal);
 const inSight=seen&&target<4&&(alive&1<<target);
 const distance=hypot(u-x,v-y);
 const ahead=inSight&&((at===target&&distance<28)||hypot(...point(d,items[target]).map((z,i)=>z-(i?y:x)))<21);
 if(d===0&&task===0&&first){
   if(pathTime<(ntsc?112:94))return 0;
   first=false;
 }
 if(ahead){
   const delta=wrap(read(241)-theta+1);
   return abs(delta)>2?turn(delta):16;
 }
 const queue=[[cell]],visited=new Set([cell]);
 let path;
 for(const p of queue){
   let i=p[p.length-1];
   if(i===dest){path=p;break;}
   for(const k of [i-1,i+1,i-16,i+16]){
     if(visited.has(k)||map[k]==='#')continue;
     if(k!==dest&&'0123'.includes(map[k])&&(alive&1<<Number(map[k])))continue;
     visited.add(k);queue.push([...p,k]);
   }
 }
 if(!path)throw Error('no route '+goal+' '+info().join(' '));
 let next=path[1]??dest;
 for(let i=2;i<path.length&&path[i]-path[i-1]===path[1]-cell;i++)next=path[i];
 const gx=(next&15)*16+8,gy=(next>>4)*16+8+(d&1)*128;
 const delta=wrap(round(128*atan2(gy-y,gx-x)/PI)-theta);
 if(abs(delta)>7)return turn(delta);
 return 1+(abs(delta)>1?turn(delta):0);
}
module.exports=navigate;
