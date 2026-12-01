(() => {
  const rules=globalThis.valeMapas.combat;
  const names={base:'Golpe do guardião',ring:'Anel esmagador',cross:'Cruz de impacto',
    lanes:'Três investidas',marks:'Marcas de condenação',pool:'Solo corrompido',echo:'Onda dupla'};
  let hazards=[];

  function phase(m) {
    return rules.fases.filter(threshold=>m.hp/m.maxHp<=threshold).length;
  }

  function prepare(m,target) {
    const t=types[m.type], stage=phase(m), moves=rules.roteiros[m.type];
    const strikes=(m.strikes||0)+1;
    let cursor=m.bossCursor||0, mode='base';
    if(stage>(m.bossPhase||0))mode=moves[stage-1];
    else if(strikes%(stage?2:3)===0)mode=moves[cursor++%moves.length];
    const mx=m.x,mz=m.z, px=target.x,pz=target.z;
    const yaw=Math.atan2(px-mx,pz-mz), gap=dist(m,target);
    const area=(shape,x,z,r,a=yaw,width=1,inner=0)=>({shape,x,z,r,a,width,inner});
    let areas,after=null;
    switch(mode){
      case 'ring': areas=[area('ring',mx,mz,7.2+stage*.4,yaw,1,1.9)];break;
      case 'cross': areas=[0,1,2,3].map(i=>area('line',mx,mz,8.9,yaw+i*Math.PI/2,.94));break;
      case 'lanes': areas=[-2.8,0,2.8].map(d=>area('line',mx+Math.cos(yaw)*d,mz-Math.sin(yaw)*d,9.4,yaw,.74));break;
      case 'marks':
        areas=[area('circle',px,pz,1.72),...[-2.55,2.55].map(d=>area('circle',px+Math.cos(yaw)*d,pz-Math.sin(yaw)*d,1.35))];
        break;
      case 'pool':
        areas=[area('circle',px,pz,2.55)];
        after={...area('circle',px,pz,2.5),warning:.33,life:4.4+stage*.45,interval:.67,factor:.43};
        break;
      case 'echo':
        areas=gap<5?[area('circle',mx,mz,3+stage*.22)]:[area('circle',px,pz,2.1)];
        after={...area('ring',areas[0].x,areas[0].z,6.5,yaw,1,2.12),warning:.89-.065*stage,life:.24,interval:1,factor:.91};
        break;
      default:
        if(gap<=t.range+.45&&strikes%2)areas=[area('circle',mx,mz,t.range+.6)];
        else if(t.pattern==='target')areas=[area('circle',px,pz,2.5)];
        else if(t.pattern==='cone')areas=[area('cone',mx,mz,8.2)];
        else areas=[area('line',mx,mz,9.2,yaw,1.18)];
    }
    const spot=areas[0], wind=Math.max(.72,t.wind+(mode==='base'?0:.29)-stage*.095);
    Object.assign(m,{strikes,bossPhase:stage,bossCursor:cursor,attackAreas:areas,attackName:names[mode],
      aftershock:after,special:mode!=='base',wind,windTotal:wind,stun:0,lockRot:yaw,
      warnX:spot.x,warnZ:spot.z,warnShape:spot.shape,warnR:spot.r,warnWidth:spot.width});
  }

  function contains(a,p) {
    const x=p.x-a.x,z=p.z-a.z,d=Math.hypot(x,z);
    if(a.shape==='ring')return d>=a.inner&&d<=a.r;
    const along=x*Math.sin(a.a)+z*Math.cos(a.a);
    if(a.shape==='line')return along>=-.15&&along<=a.r&&Math.abs(x*Math.cos(a.a)-z*Math.sin(a.a))<=a.width;
    if(a.shape==='cone')return d<=a.r&&(d<.25||along/d>=.5);
    return d<=a.r;
  }

  function resolve(m){
    if(m.attackAreas.some(a=>contains(a,player)))hurt(m.dmg*(m.special?1.19:1)*[1,1.11,1.24][phase(m)],m);
    if(m.aftershock)hazards.push({...m.aftershock,sourceId:m.id,next:0});
    delete m.attackAreas;
    delete m.aftershock;
  }

  function tick(dt){
    if(net.mode||!hazards.length)return;
    const owners=new Map(monsters.filter(m=>!m.dead).map(m=>[m.id,m]));
    for(const h of hazards){
      const source=owners.get(h.sourceId);
      if(!source){h.life=0;continue;}
      h.warning-=dt;
      if(h.warning>0)continue;
      h.life-=dt;
      h.next-=dt;
      if(h.life>0&&h.next<=0){
        h.next=h.interval;
        if(contains(h,player))hurt(source.dmg*h.factor*[1,1.11,1.24][phase(source)],source);
      }
    }
    hazards=hazards.filter(h=>h.life>0);
  }

  function paintArea(a, fill, line){
    const p=project(a.x,.04,a.z);
    ctx.save();
    ctx.beginPath();
    if(a.shape==='line'){
      for(const [i,[along,side]] of [[-.15,-a.width],[a.r,-a.width],[a.r,a.width],[-.15,a.width]].entries()){
        const worldX=a.x+Math.sin(a.a)*along+Math.cos(a.a)*side;
        const worldZ=a.z+Math.cos(a.a)*along-Math.sin(a.a)*side;
        const v=project(worldX,.04,worldZ);
        if(i===0)ctx.moveTo(v.x,v.y);else ctx.lineTo(v.x,v.y);
      }
      ctx.closePath();
    }else if(a.shape==='cone'){
      ctx.moveTo(p.x,p.y);
      for(let i=0;i<=28;i++){
        const angle=a.a+Math.PI*(i/42-1/3), v=project(a.x+Math.sin(angle)*a.r,.04,a.z+Math.cos(angle)*a.r);
        ctx.lineTo(v.x,v.y);
      }
      ctx.closePath();
    }else{
      const r=a.r*scale;
      ctx.ellipse(p.x,p.y,r,r*.613,0,0,TAU);
      if(a.shape==='ring'){
        const safe=a.inner*scale;
        ctx.moveTo(p.x+safe,p.y);
        ctx.ellipse(p.x,p.y,safe,safe*.613,0,0,TAU);
      }
    }
    ctx.fillStyle=fill;
    ctx.strokeStyle=line;
    ctx.lineWidth=2;
    ctx.fill('evenodd');
    ctx.stroke();
    ctx.restore();
  }

  const oldOverlay=renderOverlay;
  renderOverlay=function(){
    oldOverlay();
    for(const a of hazards)paintArea(a,a.warning>0?'#e9a4523d':'#bc684655',a.warning>0?'#ffe2a5':'#df9a68');
    for(const m of monsters){
      if(m.dead||m.wind<=0||!m.attackAreas?.length)continue;
      const danger=clamp(1-m.wind/m.windTotal,0,1);
      for(const a of m.attackAreas){
        paintArea(a,`rgba(236,92,53,${.18+danger*.20})`,'#ffb77b');
        if(a.shape==='ring'&&dist(a,player)<10){
          const p=project(a.x,.08,a.z);
          textAt('Centro seguro',p.x,p.y+15,'#ccebd4',11);
        }
      }
      if(dist(m,player)<18){
        const p=project(m.x,(arteInvernal.monsterLabel(m)||2)+.6,m.z);
        textAt(m.attackName,p.x,p.y,'#ffe1ab',12,800);
        ctx.fillStyle='#2b1518';
        ctx.fillRect(p.x-34,p.y+5,68,4);
        ctx.fillStyle='#ffad70';
        ctx.fillRect(p.x-34,p.y+5,68*danger,4);
      }
    }
  };

  const updateBossLabel=updateUI;
  updateUI=function(){
    updateBossLabel();
    const m=monsters.find(m=>!m.dead&&isBoss(m));
    if(!m)return;
    const status=['',' · Fúria',' · Fúria final'][phase(m)];
    $('bossbar').querySelector('.bossname').textContent=types[m.type].name+status;
  };

  globalThis.valeCombate={
    rules,prepare,resolve,tick,phase,contains,
    reset:()=>{hazards=[];},
    setHazards:value=>{hazards=value;},
  };
})();
