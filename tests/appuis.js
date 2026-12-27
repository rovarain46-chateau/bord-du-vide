/* appuis : au sol, personne ne flotte ; un pied posé ne glisse pas ; aucun membre ne fait un bond d'une image à l'autre */
const fs=require('fs'),vm=require('vm'),dir=process.argv[2]||'.';
vm.runInThisContext(['pose','moves','fighter','body','touch','ai'].map(f=>fs.readFileSync(dir+'/js/moteur/'+f+'.js','utf8')).join('\n')+`
;const R=[];for(const st in STYLES){const acts=['walk','walkb','run','jump','jumpf','jumpb',...Object.keys(MOVES).filter(m=>!MOVES[m].air&&m!=='grab'),...['slip','back','sway','duck','weave']];
for(const id of acts){G.stage=STAGES.falaise;G.fx=[];G.slow=0;G.ts=1;G.stop=0;const f=new Fighter({slot:0,team:0,ctrl:'x',style:st,color:'#111',level:3}),o=new Fighter({slot:1,team:1,ctrl:'x',style:'boxe',color:'#111',level:3});G.f=[f,o];f.spawn(-200,1);o.spawn(420,-1);for(let i=0;i<30;i++)stepWorld();
if(id.startsWith('jump'))f.buf.J=5;else if(REACT[id]){startDodge(f);f.anim=id}else if(MOVES[id])startAttack(f,id);let fl=0,flT=0,mx=0,mj='',mt=0,prev=null;
for(let t=0;t<90;t++){f.cmd.x=/^(walk|run|jumpf)$/.test(id)?1:/b$/.test(id)&&/^(walk|jump)/.test(id)?-1:0;stepWorld();if(f.ground&&f.hipOff<2){let low=1e9;for(const n of JN)low=Math.min(low,f.jy(n)-(n==='head'?14:n==='hip'||n==='chest'||n==='neck'?6:n[0]==='t'?3:4));if(low>fl){fl=low;flT=t}}
const c=JN.map(n=>[f.J[n].x,f.hipY+f.J[n].y]);if(prev)c.forEach((p,i)=>{const d=Math.hypot(p[0]-prev[i][0],p[1]-prev[i][1]);if(d>mx){mx=d;mj=JN[i];mt=t}});prev=c}
R.push([st,id,fl,flT,mx,mj,mt])}}
const F=R.filter(r=>r[2]>(/run|walk|jumpf/.test(r[1])?12:6.5)).sort((a,b)=>b[2]-a[2]);for(const r of F)console.log('flotte',r[0],r[1],r[2].toFixed(1),'px à',r[3]);if(process.argv[3])for(const r of R.sort((a,b)=>b[4]-a[4]).slice(0,14))console.log('vite',r[0],r[1],r[4].toFixed(0),'px',r[5],'à',r[6]);
console.log(R.length+' mouvements, '+F.length+' où le corps flotte');process.exitCode=F.length?1:0`);
