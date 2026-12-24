/* à coller dans la console du jeu : un robot suit les quatre leçons avec les vraies touches et signale celles qu'on ne peut pas finir */
globalThis.botLecon=function(ids){const out=[];for(const id of ids||Object.keys(STYLES)){Lesson.open(id);Game.paused=true;Game.vsT=0;const log=[];let last=-1,t0=0,t=0,q=[],hold={};
 const key=(k,n=3)=>q.push([k,n]);for(;t<60*60*4&&Lesson.i<Lesson.steps.length;t++){const s=Lesson.steps[Lesson.i];if(Lesson.i!==last){if(last>=0)log.push(Lesson.steps[last].n+' '+((t-t0)/60).toFixed(1)+'s');last=Lesson.i;t0=t;q=[];Input.clear()}if(t-t0>60*40){log.push('BLOQUÉ '+s.n);break}
  const [f,v]=G.f,dx=v.x-f.x,d=Math.abs(dx),to=dx>0?'R':'L',aw=dx>0?'L':'R',h=Input.held[0];const go=(k)=>{h.L=h.R=false;if(k)h[k]=true};
  for(const k in hold)if(--hold[k]<=0){Input.up(0,k);delete hold[k]}if(q.length&&!Object.keys(hold).length){const[k,n]=q.shift();Input.down(0,k);hold[k]=n}
  if(!Lesson.wait){const near=(x)=>{if(d>x){go(to);return false}go();return true},free=f.state==='stand'&&!q.length;
   if(s.n==='Se déplacer')go(Lesson.near?aw:to);else if(s.dummy==='attack'){const m=v.move,on=v.state==='attack'&&m&&m.a&&v.t>m.a[0]-(s.cue==='G'?14:7)&&v.t<m.a[1];if(s.cue==='G'){h.G=v.state==='attack';}else if(on&&!q.length&&f.state==='stand')key('D');if(s.n==='Contre'&&f.counter>0&&!q.length&&near(84))key('P');else if(d>150)go(to);else go()}
   else if(s.n==='Viser les jambes'){if(near(80)&&free){h.Dn=true;key('K');}else if(f.state!=='stand'&&!q.length)h.Dn=false}
   else if(s.n==='Coup en l’air'){if(f.state==='air'&&!q.length&&f.vy<6)key('K');else if(near(105)&&free&&f.ground)key('J')}
   else if(s.n==='Coup lancé'){if(!this.run)go(aw);if(d>330)this.run=1;if(this.run)go(to);if(this.run<0)this.run++;else if(this.run&&d<188){key('K');this.run=-8}}
   else if(Object.values(THROWS).some(T=>T.n===s.n)){const k=Object.entries(f.S.m).find(([,x])=>typeof x==='string'&&THROWS[x].n===s.n)[0][1];if(near(84)&&free){go(k==='F'?to:k==='B'?aw:null);h.Dn=k==='D';key('T')}else if(f.state!=='stand')h.Dn=false}
   else if(s.n==='Éjecter'){if(near(80)&&free){if(Math.random()<.5)go(to);key(Math.random()<.5?'K':'P')}}
   else{const c=Object.entries(f.S.combos).find(([,o])=>o.n===s.n),sq=c?c[0]:'PPP';if(f.state==='stand'&&!q.length){this.k=0;if(near(82))key(sq[this.k++])}else if(f.contact>0&&this.k<sq.length&&f.atk!==this.at&&f.state==='attack'){this.at=f.atk;key(sq[this.k++])}}}
  else{Input.clear();q=[];hold={}}
  Game.step()}
 out.push(id+' : '+(Lesson.i>=Lesson.steps.length?'finie en '+(t/60|0)+'s':'NON FINIE')+' | '+log.join(', '));}Game.paused=false;Lesson.leave();UI.show('home');return out.join('\n')};
